-- Fixes from the pre-launch audit. Functions are replaced in place, so their grants stay as they were.
-- supabase/tests/audit.sql covers each one.


-- An archived account must stay at zero, so entries on it cannot be removed or moved until it is restored.
create function private.check_not_archived(p_tx uuid) returns void language plpgsql set search_path = '' as $$
declare v text;
begin
  select a.name into v from public.ledger_entries l join public.financial_accounts a on a.id = l.account_id
  where l.transaction_id = p_tx and a.archived_at is not null limit 1;
  if found then raise exception 'Account % is archived. Restore it before changing this entry.', v using errcode='P0001'; end if;
end $$;

create or replace function private.unpost_transaction(p_tx uuid) returns void language plpgsql set search_path = '' as $$
begin
  perform private.check_not_archived(p_tx);
  delete from public.ledger_entries where transaction_id = p_tx;
  update public.transactions set deleted_at = now(), deleted_by = auth.uid() where id = p_tx and deleted_at is null;
end $$;

create or replace function public.save_transaction(p_business uuid, p_id uuid, p jsonb, p_key uuid default null) returns uuid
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

  perform private.check_not_archived(p_id);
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

-- These now take the same lock as every other write, before any row lock, so archiving cannot race with an entry.

create or replace function public.delete_transaction(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare t public.transactions;
begin
  select * into t from public.transactions where id = p_id and deleted_at is null;
  if found then perform private.lock_business(t.business_id); end if;
  select * into t from public.transactions where id = p_id and deleted_at is null for update;
  if not found or not private.branch_ok(t.business_id, t.branch_id) then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(t.business_id, 'tx.write');
  if t.source not in ('manual','demo') then raise exception 'This entry belongs to another record. Change it there instead.' using errcode='P0001'; end if;
  perform private.unpost_transaction(p_id);
end $$;

create or replace function public.delete_asset(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare a public.assets;
begin
  select * into a from public.assets where id = p_id and deleted_at is null;
  if found then perform private.lock_business(a.business_id); end if;
  select * into a from public.assets where id = p_id and deleted_at is null for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(a.business_id, 'assets.write');
  if a.transaction_id is not null then perform private.unpost_transaction(a.transaction_id); end if;
  update public.assets set deleted_at = now() where id = p_id;
end $$;

create or replace function public.archive_account(p_id uuid, p_archive boolean) returns void language plpgsql security definer set search_path = '' as $$
declare a public.financial_accounts;
begin
  select * into a from public.financial_accounts where id = p_id;
  if found then perform private.lock_business(a.business_id); end if;
  select * into a from public.financial_accounts where id = p_id for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(a.business_id, 'accounts.write');
  if p_archive and a.current_balance <> 0 then raise exception 'Transfer the remaining balance out before archiving this account.' using errcode='P0001'; end if;
  if not p_archive and exists (select 1 from public.financial_accounts where business_id = a.business_id and lower(name) = lower(a.name) and archived_at is null and id <> p_id) then
    raise exception 'You already have an account called %.', a.name using errcode='P0001'; end if;
  update public.financial_accounts set archived_at = case when p_archive then now() end where id = p_id;
end $$;

-- Changing the currency would relabel existing amounts without converting them.
create function private.lock_currency() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.ledger_entries where business_id = new.id) or exists (select 1 from public.receivables where business_id = new.id)
     or exists (select 1 from public.payables where business_id = new.id) or exists (select 1 from public.assets where business_id = new.id) then
    raise exception 'The currency cannot be changed once records exist.' using errcode='P0001'; end if;
  return new;
end $$;
create trigger lock_currency before update of currency on public.businesses for each row
  when (old.currency is distinct from new.currency) execute function private.lock_currency();

-- Automatic numbers skip ones that were typed by hand; before, one clash blocked every later automatic number that month.

create or replace function private.next_number(p_business uuid, p_prefix text, p_date date) returns text language plpgsql set search_path = '' as $$
declare k text := p_prefix || '-' || to_char(p_date,'YYYYMM'); v int; v_num text;
begin
  loop
  insert into private.document_counters (business_id, prefix, n) values (p_business, k, 1)
  on conflict (business_id, prefix) do update set n = private.document_counters.n + 1 returning n into v;
    v_num := k || '-' || lpad(v::text, greatest(4, length(v::text)), '0');
    exit when not (p_prefix = 'AR' and exists (select 1 from public.receivables where business_id = p_business and number = v_num and deleted_at is null))
      and not (p_prefix = 'AP' and exists (select 1 from public.payables where business_id = p_business and number = v_num and deleted_at is null));
  end loop;
  return v_num;
end $$;

-- The activity log spans every module, so staff limited to some modules cannot open it.

create or replace function private.denial(m public.business_members, act text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  b public.businesses;
  module text := case split_part(act,'.',1) when 'tx' then 'transactions' when 'income' then 'transactions'
    when 'export' then 'reports' when 'ai' then 'reports' else split_part(act,'.',1) end;
  is_write boolean := act not like '%.read%' and act not in ('export','billing.manage','members.manage','settings.manage');
begin
  if m.id is null then return 'role'; end if;
  select * into b from public.businesses where id = m.business_id;
  if b.id is null or b.deleted_at is not null then return 'role'; end if;
  if exists (select 1 from public.profiles where id in (m.user_id, b.owner_id) and suspended_at is not null) then return 'role'; end if;
  if not private.role_allows(m.role, act) then return 'role'; end if;
  if m.modules is not null and module = any (array['transactions','accounts','receivables','payables','assets','reports'])
     and not module = any (m.modules) then return 'role'; end if;
  if m.modules is not null and act = 'activity.read' then return 'role'; end if;
  if m.branch_id is not null and act <> all (array['tx.read','tx.read_own','tx.write','income.create','contacts.read']) then return 'role'; end if;
  if m.role <> 'owner' and not private.has_feature(b.id,'multi_user') then return 'plan'; end if;
  if act in ('receivables.write','payables.write') and not private.has_feature(b.id,'receivables') then return 'plan'; end if;
  if act = 'export' and not private.has_feature(b.id,'export') then return 'plan'; end if;
  if act = 'ai.use' and not private.has_feature(b.id,'ai') then return 'plan'; end if;
  if act = 'members.manage' and not private.has_feature(b.id,'multi_user') then return 'plan'; end if;
  if act = 'branches.write' and not private.has_feature(b.id,'branches') then return 'plan'; end if;
  if is_write and not private.within_business_limit(b.id) then return 'plan'; end if;
  return null;
end $$;

-- Paid reports were locked in the pages only. The database now refuses them too.

create function private.require_feature(p_business uuid, p_features text[]) returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from unnest(p_features) f where private.has_feature(p_business, f)) then
    raise exception 'Your current plan does not include this. Upgrade to continue.' using errcode='P0001', hint='plan'; end if;
end $$;

create or replace function public.report_cash_series(p_business uuid, p_from date, p_to date, p_grain text)
returns table (bucket date, inflow numeric, outflow numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require(p_business, 'reports.read');
  perform private.require_feature(p_business, array['full_reports','advanced_charts']);
  if p_grain not in ('day','week','month','year') or p_to < p_from or p_to - p_from > 4000 then raise exception 'Invalid date range.' using errcode='P0001'; end if;
  return query
  select g::date, coalesce(sum(l.amount) filter (where l.direction = 'debit'),0), coalesce(sum(l.amount) filter (where l.direction = 'credit'),0)
  from generate_series(date_trunc(p_grain, p_from::timestamp), p_to::timestamp, ('1 ' || p_grain)::interval) g
  left join (select e.entry_date, e.direction, e.amount from public.ledger_entries e join public.transactions t on t.id = e.transaction_id
     where e.business_id = p_business and t.type <> 'transfer' and e.entry_date between p_from and p_to) l
    on date_trunc(p_grain, l.entry_date::timestamp) = g
  group by g order by g;
end $$;

create or replace function public.report_cash_flow(p_business uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_open numeric; v_new numeric; v_close numeric; v_ops jsonb; v_inv numeric;
begin
  perform private.require(p_business, 'reports.read');
  perform private.require_feature(p_business, array['full_reports']);
  select coalesce(sum(s) filter (where entry_date < p_from),0), coalesce(sum(s) filter (where entry_date >= p_from and transaction_id is null),0), coalesce(sum(s),0)
  into v_open, v_new, v_close
  from (select entry_date, transaction_id, case direction when 'debit' then amount else -amount end s from public.ledger_entries where business_id = p_business and entry_date <= p_to) x;
  select coalesce(jsonb_agg(jsonb_build_object('type',type,'name',name,'amount',amount) order by type desc, amount desc),'[]') into v_ops from (
    select t.type, c.name, sum(t.amount) amount from public.transactions t join public.categories c on c.id = t.category_id
    where t.business_id = p_business and t.deleted_at is null and t.type in ('income','expense') and t.transaction_date between p_from and p_to group by 1,2) q;
  select coalesce(sum(amount),0) into v_inv from public.transactions
  where business_id = p_business and deleted_at is null and type = 'asset_purchase' and transaction_date between p_from and p_to;
  return jsonb_build_object('opening', v_open, 'new_account_balances', v_new, 'operating', v_ops, 'asset_purchases', v_inv, 'closing', v_close);
end $$;

create or replace function public.report_outstanding(p_business uuid, p_kind text, p_from date, p_to date)
returns table (id uuid, contact text, number text, issue_date date, due_date date, total numeric, paid numeric, remaining numeric, days_overdue int)
language plpgsql stable security definer set search_path = '' as $$
declare v_asof date := least(p_to, private.business_today(p_business));
begin
  perform private.require(p_business, 'reports.read');
  perform private.require_feature(p_business, array['full_reports']);
  if p_kind = 'receivable' then
    return query select r.id, c.name, r.number, r.issue_date, r.due_date, r.total_amount, coalesce(x.paid,0), r.total_amount - coalesce(x.paid,0),
      case when r.total_amount > coalesce(x.paid,0) then greatest(v_asof - r.due_date,0) else 0 end
    from public.receivables r join public.customers c on c.id = r.customer_id
    left join lateral (select sum(y.amount) paid from public.receivable_payments y where y.receivable_id = r.id and y.voided_at is null and y.payment_date <= p_to) x on true
    where r.business_id = p_business and r.deleted_at is null and r.issue_date <= p_to
      and (r.issue_date >= p_from or r.total_amount > coalesce(x.paid,0)) order by r.due_date;
  else
    return query select r.id, c.name, r.number, r.issue_date, r.due_date, r.total_amount, coalesce(x.paid,0), r.total_amount - coalesce(x.paid,0),
      case when r.total_amount > coalesce(x.paid,0) then greatest(v_asof - r.due_date,0) else 0 end
    from public.payables r join public.suppliers c on c.id = r.supplier_id
    left join lateral (select sum(y.amount) paid from public.payable_payments y where y.payable_id = r.id and y.voided_at is null and y.payment_date <= p_to) x on true
    where r.business_id = p_business and r.deleted_at is null and r.issue_date <= p_to
      and (r.issue_date >= p_from or r.total_amount > coalesce(x.paid,0)) order by r.due_date;
  end if;
end $$;

-- New-transaction notices follow each person's own modules and branch.

create or replace function private.on_transaction() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if new.source = 'demo' then return null; end if;
  for r in select m.user_id from public.business_members m where m.business_id = new.business_id and m.role in ('owner','admin') and m.user_id <> new.created_by
    and private.denial(m, 'tx.read') is null and (m.branch_id is null or m.branch_id is not distinct from new.branch_id) loop
    perform private.notify(r.user_id, new.business_id, 'transaction', 'New ' || replace(new.type::text,'_',' ') || ' recorded',
      private.display_name(new.created_by) || ': ' || new.description, '/b/' || new.business_id || '/transactions?view=' || new.id, 'tx:' || new.id);
  end loop;
  return null;
end $$;

create or replace function public.remove_member(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.business_members;
begin
  select * into m from public.business_members where id = p_id for update;
  if not found or m.role = 'owner' or not (m.user_id = auth.uid() or coalesce((private.membership(m.business_id)).role = 'owner', false)) then
    raise exception 'You do not have permission to do this.' using errcode='P0001'; end if;
  delete from public.business_members where id = p_id;
  delete from public.notifications where user_id = m.user_id and business_id = m.business_id;
end $$;

-- Billing:
--   * unused time worth more than the new plan's price becomes extra days instead of being lost;
--   * an old upgrade invoice paid after the plan already changed buys only what was paid for;
--   * a card payment cancelled after it was captured ends the plan, like a refund.

create or replace function public.apply_invoice_payment(p_order text, p_status text, p_amount numeric, p_event_key text, p_txn text, p_type text, p_payload jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare i public.invoices; pl public.subscription_plans; cp public.subscription_plans; v_start timestamptz; v_end timestamptz; v_sub uuid; v_result text; v_paid numeric; v_extra numeric;
begin
  select * into i from public.invoices where order_id = p_order for update;
  if not found then return 'unknown_order'; end if;
  insert into public.payment_events (provider, event_key, order_id, status, payload) values ('midtrans', p_event_key, p_order, p_status, p_payload) on conflict do nothing;
  if not found then return 'duplicate'; end if;

  if p_status = 'failed' and i.status = 'paid' and p_payload->>'transaction_status' = 'cancel' then p_status := 'refunded'; end if;

  if p_status = 'paid' then
    if p_amount is distinct from i.amount then v_result := 'amount_mismatch';
    elsif i.status in ('paid','refunded') then v_result := 'already_' || i.status;
    else
      perform pg_advisory_xact_lock(hashtextextended('bill' || i.user_id::text, 0));
      select * into pl from public.subscription_plans where id = i.plan_id;
      cp := private.effective_plan(i.user_id);
      if cp.price > 0 and pl.price > cp.price then
        select coalesce(floor(sum(s.price_paid * extract(epoch from s.period_end - greatest(now(), s.period_start)) / nullif(extract(epoch from s.period_end - s.period_start),0))),0) - i.credit
        into v_extra from public.subscriptions s where s.user_id = i.user_id and s.status = 'active' and s.period_end > now();
        if v_extra < i.plan_price / 30 then v_extra := 0; end if; -- less than a day: the credit was only worked out a little earlier
        v_paid := i.plan_price + v_extra;
        update public.subscriptions set status = 'replaced', period_end = greatest(period_start, now()) where user_id = i.user_id and status = 'active' and period_end > now();
        v_start := now();
      else
        select greatest(now(), max(period_end)) into v_start from public.subscriptions where user_id = i.user_id and status = 'active' and period_end > now();
        v_start := coalesce(v_start, now());
        v_paid := i.amount;
        update public.subscriptions set cancel_at_period_end = false, next_plan_id = null where user_id = i.user_id and status = 'active' and period_end > now();
      end if;
      v_end := v_start + interval '1 month' * (v_paid / i.plan_price)::float8;
      insert into public.subscriptions (user_id, plan_id, price_paid, period_start, period_end) values (i.user_id, i.plan_id, v_paid, v_start, v_end) returning id into v_sub;
      update public.invoices set status = 'paid', paid_at = now(), subscription_id = v_sub, provider_transaction_id = p_txn, payment_type = p_type where id = i.id;
      perform private.notify(i.user_id, null, 'subscription', pl.name || ' plan is active', 'Payment received. Active until ' || to_char(v_end at time zone 'Asia/Jakarta','DD/MM/YYYY') || '.', '/billing', 'paid:' || i.id);
      v_result := 'activated';
    end if;
  elsif p_status = 'refunded' then
    update public.invoices set status = 'refunded' where id = i.id;
    update public.subscriptions set status = 'refunded', period_end = least(period_end, greatest(period_start, now())) where id = i.subscription_id;
    v_result := 'refunded';
  elsif p_status in ('failed','expired') and i.status = 'pending' then
    update public.invoices set status = p_status::public.invoice_status, provider_transaction_id = p_txn, payment_type = p_type where id = i.id;
    v_result := p_status;
  else v_result := 'noted'; end if;
  update public.payment_events set result = v_result where provider = 'midtrans' and event_key = p_event_key;
  return v_result;
end $$;

-- An answer cut off by a server restart no longer uses up quota for the rest of the month.

create or replace function public.refresh_all_notifications() returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select id from public.businesses where deleted_at is null and not is_demo loop perform private.refresh_business(r.id); n := n + 1; end loop;
  for r in select distinct user_id from public.subscriptions where period_end > now() - interval '7 days' loop perform private.refresh_subscription(r.user_id); end loop;
  delete from public.notifications where created_at < now() - interval '90 days';
  update public.ai_usage_logs set status = 'failed' where status = 'running' and created_at < now() - interval '1 hour';
  delete from public.error_logs where created_at < now() - interval '90 days';
  delete from private.rate_limits where window_start < now() - interval '1 day';
  return n;
end $$;

-- Postgres lets everyone call a new function by default; these are internal.
revoke execute on function private.check_not_archived(uuid), private.lock_currency(), private.require_feature(uuid, text[]) from public, anon, authenticated;
