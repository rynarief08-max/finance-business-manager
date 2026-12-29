-- Every operation that moves money. Clients cannot write these tables directly;
-- each function checks permission and plan, then does all its writes in one database transaction.

-- The single place account balances change.
create function private.apply_ledger() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then raise exception 'Ledger entries are immutable; repost instead.'; end if;
  if tg_op = 'INSERT' then
    update public.financial_accounts set current_balance = current_balance + case new.direction when 'debit' then new.amount else -new.amount end where id = new.account_id;
  else
    update public.financial_accounts set current_balance = current_balance - case old.direction when 'debit' then old.amount else -old.amount end where id = old.account_id;
  end if;
  return null;
end $$;
create trigger apply_ledger after insert or update or delete on public.ledger_entries for each row execute function private.apply_ledger();

-- Serializes financial writes per business: quota checks, numbering and idempotency stay race-free.
create function private.lock_business(p_business uuid) returns void language sql set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended(p_business::text, 0))
$$;

create function private.next_number(p_business uuid, p_prefix text, p_date date) returns text language plpgsql set search_path = '' as $$
declare k text := p_prefix || '-' || to_char(p_date,'YYYYMM'); v int;
begin
  insert into private.document_counters (business_id, prefix, n) values (p_business, k, 1)
  on conflict (business_id, prefix) do update set n = private.document_counters.n + 1 returning n into v;
  return k || '-' || lpad(v::text, greatest(4, length(v::text)), '0');
end $$;

create function private.month_usage(p_business uuid) returns int language sql stable set search_path = '' as $$
  select count(*)::int from public.transactions t join public.businesses b on b.id = t.business_id
  where t.business_id = p_business and t.deleted_at is null and t.source <> 'demo'
    and t.created_at >= date_trunc('month', now() at time zone b.timezone) at time zone b.timezone
$$;

create function private.check_quota(p_business uuid) returns void language plpgsql set search_path = '' as $$
declare v_max int;
begin
  select (private.effective_plan(owner_id)).max_transactions_per_month into v_max from public.businesses where id = p_business;
  if v_max is not null and private.month_usage(p_business) >= v_max then
    raise exception 'You have used all % transactions included this month. Upgrade to record more.', v_max using errcode='P0001', hint='plan';
  end if;
end $$;

create function private.check_category(p_business uuid, p_category uuid, p_kind public.category_kind) returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.categories where id = p_category and business_id = p_business and kind = p_kind) then
    raise exception 'Choose a valid % category.', p_kind using errcode='P0001'; end if;
end $$;

create function private.upsert_customer(p_business uuid, p_name text) returns uuid language plpgsql set search_path = '' as $$
declare v uuid;
begin
  p_name := left(trim(coalesce(p_name,'')), 120);
  if p_name = '' then return null; end if;
  insert into public.customers (business_id, name) values (p_business, p_name)
  on conflict (business_id, lower(name)) where deleted_at is null do update set updated_at = now() returning id into v;
  return v;
end $$;
create function private.upsert_supplier(p_business uuid, p_name text) returns uuid language plpgsql set search_path = '' as $$
declare v uuid;
begin
  p_name := left(trim(coalesce(p_name,'')), 120);
  if p_name = '' then return null; end if;
  insert into public.suppliers (business_id, name) values (p_business, p_name)
  on conflict (business_id, lower(name)) where deleted_at is null do update set updated_at = now() returning id into v;
  return v;
end $$;

create function private.post_entries(p_tx uuid) returns void language plpgsql set search_path = '' as $$
declare t public.transactions; v_to uuid;
begin
  select * into t from public.transactions where id = p_tx;
  if t.type = 'transfer' then
    select to_account_id into v_to from public.transfers where transaction_id = p_tx;
    insert into public.ledger_entries (business_id, account_id, transaction_id, entry_date, direction, amount) values
      (t.business_id, t.account_id, p_tx, t.transaction_date, 'credit', t.amount),
      (t.business_id, v_to, p_tx, t.transaction_date, 'debit', t.amount);
  else
    insert into public.ledger_entries (business_id, account_id, transaction_id, entry_date, direction, amount)
    values (t.business_id, t.account_id, p_tx, t.transaction_date, case when t.type = 'income' then 'debit' else 'credit' end, t.amount);
  end if;
end $$;

create function private.check_account(p_business uuid, p_account uuid, p_date date) returns void language plpgsql set search_path = '' as $$
declare a public.financial_accounts;
begin
  select * into a from public.financial_accounts where id = p_account and business_id = p_business;
  if not found then raise exception 'Choose a cash account.' using errcode='P0001'; end if;
  if a.archived_at is not null then raise exception 'Account % is archived.', a.name using errcode='P0001'; end if;
  if p_date is null then raise exception 'Date is required.' using errcode='P0001'; end if;
  if p_date < a.opening_date then
    raise exception 'Date is before account % was opened (%). Change the date or the account''s opening date.', a.name, to_char(a.opening_date,'DD/MM/YYYY') using errcode='P0001'; end if;
  if p_date > private.business_today(p_business) then raise exception 'Date cannot be in the future.' using errcode='P0001'; end if;
end $$;

create function private.post_transaction(p_business uuid, p_user uuid, p_type public.transaction_type, p_date date, p_category uuid, p_description text,
  p_amount numeric, p_method public.payment_method, p_account uuid, p_to uuid, p_customer uuid, p_supplier uuid, p_party text,
  p_reference text, p_notes text, p_branch uuid, p_source text, p_key uuid) returns uuid language plpgsql set search_path = '' as $$
declare v uuid;
begin
  perform private.check_account(p_business, p_account, p_date);
  if p_to is not null then perform private.check_account(p_business, p_to, p_date); end if;
  insert into public.transactions (business_id, number, type, transaction_date, category_id, description, amount, payment_method, account_id,
    customer_id, supplier_id, party_name, reference, notes, branch_id, source, idempotency_key, created_by)
  values (p_business, private.next_number(p_business, case p_type when 'income' then 'INC' when 'expense' then 'EXP' when 'transfer' then 'TRF' else 'AST' end, p_date),
    p_type, p_date, p_category, trim(p_description), p_amount, p_method, p_account, p_customer, p_supplier, nullif(trim(p_party),''),
    p_reference, p_notes, p_branch, p_source, p_key, p_user) returning id into v;
  if p_type = 'transfer' then
    insert into public.transfers (business_id, transaction_id, from_account_id, to_account_id, amount) values (p_business, v, p_account, p_to, p_amount);
  end if;
  perform private.post_entries(v);
  return v;
end $$;

create function private.unpost_transaction(p_tx uuid) returns void language plpgsql set search_path = '' as $$
begin
  delete from public.ledger_entries where transaction_id = p_tx;
  update public.transactions set deleted_at = now(), deleted_by = auth.uid() where id = p_tx and deleted_at is null;
end $$;

-- ---------------------------------------------------------------- transactions
create function public.save_transaction(p_business uuid, p_id uuid, p jsonb, p_key uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid; t public.transactions; m public.business_members := private.membership(p_business);
  v_type public.transaction_type := (p->>'type')::public.transaction_type;
  v_amount numeric := round((p->>'amount')::numeric, 2); v_date date := (p->>'transaction_date')::date;
  v_account uuid := (p->>'account_id')::uuid; v_to uuid := nullif(p->>'to_account_id','')::uuid;
  v_cat uuid := nullif(p->>'category_id','')::uuid; v_party text := nullif(trim(p->>'party_name'),'');
  v_branch uuid := nullif(p->>'branch_id','')::uuid; v_customer uuid; v_supplier uuid;
  v_method public.payment_method := coalesce(nullif(p->>'payment_method',''),'cash')::public.payment_method;
begin
  if v_type is null or v_type = 'asset_purchase' then raise exception 'Choose a transaction type.' using errcode='P0001'; end if;
  perform private.require(p_business, case when p_id is null and v_type = 'income' then 'income.create' else 'tx.write' end);
  if v_amount is null or v_amount <= 0 then raise exception 'Amount must be greater than zero.' using errcode='P0001'; end if;
  if nullif(trim(p->>'description'),'') is null then raise exception 'Description is required.' using errcode='P0001'; end if;
  if m.branch_id is not null then v_branch := m.branch_id; end if;
  if v_type = 'transfer' then
    v_cat := null; v_party := null;
    if v_to is null or v_to = v_account then raise exception 'Choose two different accounts.' using errcode='P0001'; end if;
  else
    v_to := null;
    perform private.check_category(p_business, v_cat, v_type::text::public.category_kind);
  end if;
  perform private.lock_business(p_business);

  if p_id is null then
    if p_key is not null then
      select id into v from public.transactions where business_id = p_business and idempotency_key = p_key;
      if found then return v; end if;
    end if;
    perform private.check_quota(p_business);
  else
    select * into t from public.transactions where id = p_id and business_id = p_business and deleted_at is null for update;
    if not found or not private.branch_ok(p_business, t.branch_id) then raise exception 'Record not found.' using errcode='P0001'; end if;
    if t.source not in ('manual','demo') then raise exception 'This entry belongs to another record. Change it there instead.' using errcode='P0001'; end if;
    if t.type <> v_type then raise exception 'The transaction type cannot be changed.' using errcode='P0001'; end if;
  end if;

  if v_type = 'income' then v_customer := private.upsert_customer(p_business, v_party);
  elsif v_type = 'expense' then v_supplier := private.upsert_supplier(p_business, v_party); end if;

  if p_id is null then
    return private.post_transaction(p_business, auth.uid(), v_type, v_date, v_cat, p->>'description', v_amount, v_method, v_account, v_to,
      v_customer, v_supplier, v_party, nullif(p->>'reference',''), nullif(p->>'notes',''), v_branch, 'manual', p_key);
  end if;

  perform private.check_account(p_business, v_account, v_date);
  if v_to is not null then perform private.check_account(p_business, v_to, v_date); end if;
  delete from public.ledger_entries where transaction_id = p_id;
  update public.transactions set transaction_date = v_date, category_id = v_cat, description = trim(p->>'description'), amount = v_amount,
    payment_method = v_method, account_id = v_account, customer_id = v_customer, supplier_id = v_supplier, party_name = v_party,
    reference = nullif(p->>'reference',''), notes = nullif(p->>'notes',''), branch_id = v_branch where id = p_id;
  if v_type = 'transfer' then
    update public.transfers set from_account_id = v_account, to_account_id = v_to, amount = v_amount where transaction_id = p_id;
  end if;
  perform private.post_entries(p_id);
  return p_id;
end $$;

create function public.delete_transaction(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare t public.transactions;
begin
  select * into t from public.transactions where id = p_id and deleted_at is null for update;
  if not found or not private.branch_ok(t.business_id, t.branch_id) then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(t.business_id, 'tx.write');
  if t.source not in ('manual','demo') then raise exception 'This entry belongs to another record. Change it there instead.' using errcode='P0001'; end if;
  perform private.unpost_transaction(p_id);
end $$;

create view public.transactions_view with (security_invoker = true) as
select t.id, t.business_id, t.number, t.type, t.transaction_date, t.category_id, c.name as category_name, t.description, t.amount,
  t.payment_method, t.account_id, a.name as account_name, tr.to_account_id, a2.name as to_account_name,
  coalesce(cu.name, su.name, t.party_name) as party_name, t.branch_id, br.name as branch_name, t.reference, t.notes, t.source,
  t.created_by, private.display_name(t.created_by) as created_by_name, t.created_at, t.updated_at,
  lower(concat_ws(' ', t.number, t.description, t.reference, coalesce(cu.name, su.name, t.party_name), c.name)) as search_text,
  exists (select 1 from public.transaction_attachments x where x.transaction_id = t.id) as has_attachment
from public.transactions t
left join public.categories c on c.id = t.category_id
left join public.financial_accounts a on a.id = t.account_id
left join public.transfers tr on tr.transaction_id = t.id
left join public.financial_accounts a2 on a2.id = tr.to_account_id
left join public.customers cu on cu.id = t.customer_id
left join public.suppliers su on su.id = t.supplier_id
left join public.branches br on br.id = t.branch_id
where t.deleted_at is null;
grant select on public.transactions_view to authenticated;

-- ---------------------------------------------------------------- accounts
create function private.set_opening(p_account uuid) returns void language plpgsql set search_path = '' as $$
declare a public.financial_accounts;
begin
  select * into a from public.financial_accounts where id = p_account;
  delete from public.ledger_entries where account_id = p_account and transaction_id is null;
  if a.opening_balance <> 0 then
    insert into public.ledger_entries (business_id, account_id, entry_date, direction, amount)
    values (a.business_id, a.id, a.opening_date, case when a.opening_balance > 0 then 'debit' else 'credit' end, abs(a.opening_balance));
  end if;
end $$;

create function public.save_account(p_business uuid, p_id uuid, p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid; v_open numeric := round(coalesce(nullif(p->>'opening_balance','')::numeric, 0), 2);
  v_date date := coalesce(nullif(p->>'opening_date','')::date, private.business_today(p_business)); v_name text := trim(coalesce(p->>'name',''));
begin
  perform private.require(p_business, 'accounts.write');
  perform private.lock_business(p_business);
  if v_name = '' then raise exception 'Account name is required.' using errcode='P0001'; end if;
  if v_date > private.business_today(p_business) then raise exception 'Date cannot be in the future.' using errcode='P0001'; end if;
  if exists (select 1 from public.financial_accounts where business_id = p_business and lower(name) = lower(v_name) and archived_at is null and id is distinct from p_id) then
    raise exception 'You already have an account called %.', v_name using errcode='P0001'; end if;
  if p_id is null then
    insert into public.financial_accounts (business_id, name, type, institution, account_number, opening_balance, opening_date)
    values (p_business, v_name, (p->>'type')::public.account_type, nullif(p->>'institution',''), nullif(p->>'account_number',''), v_open, v_date) returning id into v;
  else
    if exists (select 1 from public.ledger_entries where account_id = p_id and transaction_id is not null and entry_date < v_date) then
      raise exception 'This account has transactions before that opening date.' using errcode='P0001'; end if;
    update public.financial_accounts set name = v_name, type = (p->>'type')::public.account_type, institution = nullif(p->>'institution',''),
      account_number = nullif(p->>'account_number',''), opening_balance = v_open, opening_date = v_date
    where id = p_id and business_id = p_business and archived_at is null returning id into v;
    if v is null then raise exception 'Record not found.' using errcode='P0001'; end if;
  end if;
  perform private.set_opening(v);
  return v;
end $$;

create function public.archive_account(p_id uuid, p_archive boolean) returns void language plpgsql security definer set search_path = '' as $$
declare a public.financial_accounts;
begin
  select * into a from public.financial_accounts where id = p_id for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(a.business_id, 'accounts.write');
  if p_archive and a.current_balance <> 0 then raise exception 'Transfer the remaining balance out before archiving this account.' using errcode='P0001'; end if;
  if not p_archive and exists (select 1 from public.financial_accounts where business_id = a.business_id and lower(name) = lower(a.name) and archived_at is null and id <> p_id) then
    raise exception 'You already have an account called %.', a.name using errcode='P0001'; end if;
  update public.financial_accounts set archived_at = case when p_archive then now() end where id = p_id;
end $$;

-- Names only, so a cashier can pick an account without seeing its balance.
create function public.account_options(p_business uuid) returns table (id uuid, name text, type public.account_type)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require(p_business, 'income.create');
  return query select a.id, a.name, a.type from public.financial_accounts a where a.business_id = p_business and a.archived_at is null order by a.created_at;
end $$;

create function public.account_history(p_account uuid, p_limit int default 25, p_offset int default 0)
returns table (entry_id uuid, transaction_id uuid, entry_date date, number text, type text, description text, direction text, amount numeric, running_balance numeric, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require((select f.business_id from public.financial_accounts f where f.id = p_account), 'accounts.read');
  return query
  select l.id, l.transaction_id, l.entry_date, t.number, coalesce(t.type::text,'opening'), coalesce(t.description,'Opening balance'), l.direction, l.amount,
    sum(case l.direction when 'debit' then l.amount else -l.amount end) over (order by l.entry_date, (l.transaction_id is not null), l.seq), count(*) over ()
  from public.ledger_entries l left join public.transactions t on t.id = l.transaction_id
  where l.account_id = p_account
  order by l.entry_date desc, (l.transaction_id is not null) desc, l.seq desc limit least(p_limit,200) offset p_offset;
end $$;

-- ---------------------------------------------------------------- receivables
create function public.save_receivable(p_business uuid, p_id uuid, p jsonb, p_key uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_total numeric := round((p->>'total_amount')::numeric, 2); v_cat uuid := (p->>'category_id')::uuid;
  v_contact uuid; v_old public.receivables; v_number text := nullif(trim(p->>'number'),'');
begin
  perform private.require(p_business, 'receivables.write');
  if v_total is null or v_total <= 0 then raise exception 'Amount must be greater than zero.' using errcode='P0001'; end if;
  if nullif(trim(p->>'contact_name'),'') is null then raise exception 'Customer name is required.' using errcode='P0001'; end if;
  if (p->>'due_date')::date < (p->>'issue_date')::date then raise exception 'Due date cannot be before the issue date.' using errcode='P0001'; end if;
  perform private.check_category(p_business, v_cat, 'income');
  perform private.lock_business(p_business);
  if p_id is null then
    if p_key is not null then
      select id into v_id from public.receivables where business_id = p_business and idempotency_key = p_key;
      if found then return v_id; end if;
    end if;
  else
    select * into v_old from public.receivables where id = p_id and business_id = p_business and deleted_at is null for update;
    if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
    if v_total < v_old.amount_paid then raise exception 'Total cannot be lower than the amount already paid.' using errcode='P0001'; end if;
  end if;
  v_contact := private.upsert_customer(p_business, p->>'contact_name');
  if v_number is null then v_number := coalesce(v_old.number, private.next_number(p_business, 'AR', (p->>'issue_date')::date)); end if;
  if exists (select 1 from public.receivables where business_id = p_business and number = v_number and deleted_at is null and id is distinct from p_id) then
    raise exception 'Invoice number % is already used.', v_number using errcode='P0001'; end if;
  if p_id is null then
    insert into public.receivables (business_id, customer_id, category_id, branch_id, number, total_amount, issue_date, due_date, notes, idempotency_key, created_by)
    values (p_business, v_contact, v_cat, nullif(p->>'branch_id','')::uuid, v_number, v_total, (p->>'issue_date')::date, (p->>'due_date')::date, nullif(p->>'notes',''), p_key, auth.uid())
    returning id into v_id;
  else
    update public.receivables set customer_id = v_contact, category_id = v_cat, branch_id = nullif(p->>'branch_id','')::uuid, number = v_number,
      total_amount = v_total, issue_date = (p->>'issue_date')::date, due_date = (p->>'due_date')::date, notes = nullif(p->>'notes','')
    where id = p_id returning id into v_id;
    -- Payments already recorded follow the invoice's category and party.
    update public.transactions t set category_id = v_cat, customer_id = v_contact, party_name = trim(p->>'contact_name'), branch_id = nullif(p->>'branch_id','')::uuid
    from public.receivable_payments x where x.receivable_id = p_id and x.transaction_id = t.id and t.deleted_at is null;
  end if;
  return v_id;
end $$;

create function public.delete_receivable(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r public.receivables;
begin
  select * into r from public.receivables where id = p_id and deleted_at is null for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(r.business_id, 'receivables.write');
  if r.amount_paid > 0 then raise exception 'Void the recorded payments before deleting this record.' using errcode='P0001'; end if;
  update public.receivables set deleted_at = now() where id = p_id;
end $$;

-- Money only moves here: one payment, one transaction, one ledger entry.
create function public.record_receivable_payment(p_id uuid, p_amount numeric, p_date date, p_account uuid, p_method public.payment_method, p_notes text, p_key uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.receivables; v_pay uuid; v_tx uuid; v_name text;
begin
  if p_key is null then raise exception 'Missing request key.' using errcode='P0001'; end if;
  select * into r from public.receivables where id = p_id and deleted_at is null;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(r.business_id, 'receivables.write');
  perform private.lock_business(r.business_id);
  select id into v_pay from public.receivable_payments where business_id = r.business_id and idempotency_key = p_key;
  if found then return v_pay; end if;
  select * into r from public.receivables where id = p_id and deleted_at is null for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  p_amount := round(p_amount, 2);
  if p_amount is null or p_amount <= 0 then raise exception 'Amount must be greater than zero.' using errcode='P0001'; end if;
  if p_amount > r.total_amount - r.amount_paid then raise exception 'Payment is larger than the remaining balance.' using errcode='P0001'; end if;
  if p_date < r.issue_date then raise exception 'Payment date cannot be before the issue date.' using errcode='P0001'; end if;
  select name into v_name from public.customers where id = r.customer_id;
  perform private.check_quota(r.business_id);
  v_tx := private.post_transaction(r.business_id, auth.uid(), 'income', p_date, r.category_id, 'Payment for ' || r.number, p_amount,
    p_method, p_account, null, r.customer_id, null, v_name, r.number, nullif(p_notes,''), r.branch_id, 'receivable_payment', null);
  insert into public.receivable_payments (business_id, receivable_id, transaction_id, amount, payment_date, notes, idempotency_key, created_by)
  values (r.business_id, p_id, v_tx, p_amount, p_date, nullif(p_notes,''), p_key, auth.uid()) returning id into v_pay;
  update public.receivables set amount_paid = amount_paid + p_amount where id = p_id;
  return v_pay;
end $$;

create function public.void_receivable_payment(p_payment uuid) returns void language plpgsql security definer set search_path = '' as $$
declare x public.receivable_payments;
begin
  select * into x from public.receivable_payments where id = p_payment for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(x.business_id, 'receivables.write');
  perform private.lock_business(x.business_id);
  if x.voided_at is not null then return; end if;
  perform private.unpost_transaction(x.transaction_id);
  update public.receivable_payments set voided_at = now() where id = p_payment;
  update public.receivables set amount_paid = amount_paid - x.amount where id = x.receivable_id;
end $$;

create view public.receivables_view with (security_invoker = true) as
select r.*, c.name as contact_name, c.phone as contact_phone, r.total_amount - r.amount_paid as remaining,
  case when r.amount_paid >= r.total_amount then 'paid'
       when r.due_date < private.today(b.timezone) then 'overdue'
       when r.amount_paid > 0 then 'partially_paid' else 'unpaid' end as status,
  private.today(b.timezone) - r.due_date as days_overdue
from public.receivables r join public.businesses b on b.id = r.business_id left join public.customers c on c.id = r.customer_id
where r.deleted_at is null;
grant select on public.receivables_view to authenticated;

-- ---------------------------------------------------------------- payables
create function public.save_payable(p_business uuid, p_id uuid, p jsonb, p_key uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_total numeric := round((p->>'total_amount')::numeric, 2); v_cat uuid := (p->>'category_id')::uuid;
  v_contact uuid; v_old public.payables; v_number text := nullif(trim(p->>'number'),'');
begin
  perform private.require(p_business, 'payables.write');
  if v_total is null or v_total <= 0 then raise exception 'Amount must be greater than zero.' using errcode='P0001'; end if;
  if nullif(trim(p->>'contact_name'),'') is null then raise exception 'Supplier name is required.' using errcode='P0001'; end if;
  if (p->>'due_date')::date < (p->>'issue_date')::date then raise exception 'Due date cannot be before the issue date.' using errcode='P0001'; end if;
  perform private.check_category(p_business, v_cat, 'expense');
  perform private.lock_business(p_business);
  if p_id is null then
    if p_key is not null then
      select id into v_id from public.payables where business_id = p_business and idempotency_key = p_key;
      if found then return v_id; end if;
    end if;
  else
    select * into v_old from public.payables where id = p_id and business_id = p_business and deleted_at is null for update;
    if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
    if v_total < v_old.amount_paid then raise exception 'Total cannot be lower than the amount already paid.' using errcode='P0001'; end if;
  end if;
  v_contact := private.upsert_supplier(p_business, p->>'contact_name');
  if v_number is null then v_number := coalesce(v_old.number, private.next_number(p_business, 'AP', (p->>'issue_date')::date)); end if;
  if exists (select 1 from public.payables where business_id = p_business and number = v_number and supplier_id = v_contact and deleted_at is null and id is distinct from p_id) then
    raise exception 'Bill number % is already used.', v_number using errcode='P0001'; end if;
  if p_id is null then
    insert into public.payables (business_id, supplier_id, category_id, branch_id, number, total_amount, issue_date, due_date, notes, idempotency_key, created_by)
    values (p_business, v_contact, v_cat, nullif(p->>'branch_id','')::uuid, v_number, v_total, (p->>'issue_date')::date, (p->>'due_date')::date, nullif(p->>'notes',''), p_key, auth.uid())
    returning id into v_id;
  else
    update public.payables set supplier_id = v_contact, category_id = v_cat, branch_id = nullif(p->>'branch_id','')::uuid, number = v_number,
      total_amount = v_total, issue_date = (p->>'issue_date')::date, due_date = (p->>'due_date')::date, notes = nullif(p->>'notes','')
    where id = p_id returning id into v_id;
    -- Payments already recorded follow the bill's category and party.
    update public.transactions t set category_id = v_cat, supplier_id = v_contact, party_name = trim(p->>'contact_name'), branch_id = nullif(p->>'branch_id','')::uuid
    from public.payable_payments x where x.payable_id = p_id and x.transaction_id = t.id and t.deleted_at is null;
  end if;
  return v_id;
end $$;

create function public.delete_payable(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r public.payables;
begin
  select * into r from public.payables where id = p_id and deleted_at is null for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(r.business_id, 'payables.write');
  if r.amount_paid > 0 then raise exception 'Void the recorded payments before deleting this record.' using errcode='P0001'; end if;
  update public.payables set deleted_at = now() where id = p_id;
end $$;

-- Money only moves here: one payment, one transaction, one ledger entry.
create function public.record_payable_payment(p_id uuid, p_amount numeric, p_date date, p_account uuid, p_method public.payment_method, p_notes text, p_key uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare r public.payables; v_pay uuid; v_tx uuid; v_name text;
begin
  if p_key is null then raise exception 'Missing request key.' using errcode='P0001'; end if;
  select * into r from public.payables where id = p_id and deleted_at is null;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(r.business_id, 'payables.write');
  perform private.lock_business(r.business_id);
  select id into v_pay from public.payable_payments where business_id = r.business_id and idempotency_key = p_key;
  if found then return v_pay; end if;
  select * into r from public.payables where id = p_id and deleted_at is null for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  p_amount := round(p_amount, 2);
  if p_amount is null or p_amount <= 0 then raise exception 'Amount must be greater than zero.' using errcode='P0001'; end if;
  if p_amount > r.total_amount - r.amount_paid then raise exception 'Payment is larger than the remaining balance.' using errcode='P0001'; end if;
  if p_date < r.issue_date then raise exception 'Payment date cannot be before the issue date.' using errcode='P0001'; end if;
  select name into v_name from public.suppliers where id = r.supplier_id;
  perform private.check_quota(r.business_id);
  v_tx := private.post_transaction(r.business_id, auth.uid(), 'expense', p_date, r.category_id, 'Payment for ' || r.number, p_amount,
    p_method, p_account, null, null, r.supplier_id, v_name, r.number, nullif(p_notes,''), r.branch_id, 'payable_payment', null);
  insert into public.payable_payments (business_id, payable_id, transaction_id, amount, payment_date, notes, idempotency_key, created_by)
  values (r.business_id, p_id, v_tx, p_amount, p_date, nullif(p_notes,''), p_key, auth.uid()) returning id into v_pay;
  update public.payables set amount_paid = amount_paid + p_amount where id = p_id;
  return v_pay;
end $$;

create function public.void_payable_payment(p_payment uuid) returns void language plpgsql security definer set search_path = '' as $$
declare x public.payable_payments;
begin
  select * into x from public.payable_payments where id = p_payment for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(x.business_id, 'payables.write');
  perform private.lock_business(x.business_id);
  if x.voided_at is not null then return; end if;
  perform private.unpost_transaction(x.transaction_id);
  update public.payable_payments set voided_at = now() where id = p_payment;
  update public.payables set amount_paid = amount_paid - x.amount where id = x.payable_id;
end $$;

create view public.payables_view with (security_invoker = true) as
select r.*, c.name as contact_name, c.phone as contact_phone, r.total_amount - r.amount_paid as remaining,
  case when r.amount_paid >= r.total_amount then 'paid'
       when r.due_date < private.today(b.timezone) then 'overdue'
       when r.amount_paid > 0 then 'partially_paid' else 'unpaid' end as status,
  private.today(b.timezone) - r.due_date as days_overdue
from public.payables r join public.businesses b on b.id = r.business_id left join public.suppliers c on c.id = r.supplier_id
where r.deleted_at is null;
grant select on public.payables_view to authenticated;

-- ---------------------------------------------------------------- assets
create function public.save_asset(p_business uuid, p_id uuid, p jsonb, p_key uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid; a public.assets; v_tx uuid; v_account uuid := nullif(p->>'account_id','')::uuid;
  v_price numeric := round((p->>'purchase_price')::numeric,2); v_value numeric := round((p->>'current_value')::numeric,2); v_date date := (p->>'purchase_date')::date;
begin
  perform private.require(p_business, 'assets.write');
  perform private.lock_business(p_business);
  if nullif(trim(p->>'name'),'') is null then raise exception 'Asset name is required.' using errcode='P0001'; end if;
  if v_price is null or v_price < 0 or v_value is null or v_value < 0 then raise exception 'Enter a valid price and value.' using errcode='P0001'; end if;
  if v_date > private.business_today(p_business) then raise exception 'Date cannot be in the future.' using errcode='P0001'; end if;
  if p_id is null then
    if p_key is not null then
      select id into v from public.assets where business_id = p_business and idempotency_key = p_key;
      if found then return v; end if;
    end if;
    -- Paid from an account: cash leaves, but as an asset purchase rather than an operating expense.
    if v_account is not null and v_price > 0 then
      perform private.check_quota(p_business);
      v_tx := private.post_transaction(p_business, auth.uid(), 'asset_purchase', v_date, null, 'Asset purchase: ' || trim(p->>'name'), v_price,
        coalesce(nullif(p->>'payment_method',''),'cash')::public.payment_method, v_account, null, null, null, null, null, null, null, 'asset', null);
    end if;
    insert into public.assets (business_id, name, category, purchase_date, purchase_price, current_value, condition, description, transaction_id, idempotency_key, created_by)
    values (p_business, trim(p->>'name'), p->>'category', v_date, v_price, v_value, p->>'condition', nullif(p->>'description',''), v_tx, p_key, auth.uid()) returning id into v;
    insert into public.asset_history (business_id, asset_id, event, value, condition, created_by) values (p_business, v, 'Added', v_value, p->>'condition', auth.uid());
  else
    select * into a from public.assets where id = p_id and business_id = p_business and deleted_at is null for update;
    if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
    v := p_id;
    if a.transaction_id is not null and (a.purchase_price <> v_price or a.purchase_date <> v_date) then
      if v_price <= 0 then raise exception 'Enter a valid price and value.' using errcode='P0001'; end if;
      select account_id into v_account from public.transactions where id = a.transaction_id;
      perform private.check_account(p_business, v_account, v_date);
      delete from public.ledger_entries where transaction_id = a.transaction_id;
      update public.transactions set amount = v_price, transaction_date = v_date where id = a.transaction_id;
      perform private.post_entries(a.transaction_id);
    end if;
    update public.assets set name = trim(p->>'name'), category = p->>'category', purchase_date = v_date, purchase_price = v_price, current_value = v_value,
      condition = p->>'condition', description = nullif(p->>'description','') where id = p_id;
    if a.current_value <> v_value or a.condition <> p->>'condition' then
      insert into public.asset_history (business_id, asset_id, event, value, condition, created_by)
      values (p_business, v, case when a.current_value <> v_value then 'Revalued' else 'Condition changed' end, v_value, p->>'condition', auth.uid());
    end if;
  end if;
  return v;
end $$;

create function public.delete_asset(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare a public.assets;
begin
  select * into a from public.assets where id = p_id and deleted_at is null for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(a.business_id, 'assets.write');
  if a.transaction_id is not null then perform private.unpost_transaction(a.transaction_id); end if;
  update public.assets set deleted_at = now() where id = p_id;
end $$;
