-- Reporting. Profit and cash flow are computed from different sources on purpose:
--   profit lines  = income/expense (cash basis: when paid; accrual basis: when invoiced or billed)
--   cash movement = ledger entries on cash accounts
-- Transfers and asset purchases never reach the profit side.

create function private.profit_lines(p_business uuid, p_basis public.accounting_basis, p_from date, p_to date, p_branch uuid)
returns table (d date, kind public.category_kind, category_id uuid, party text, amount numeric)
language sql stable set search_path = '' as $$
  select t.transaction_date, t.type::text::public.category_kind, t.category_id, t.party_name, t.amount
  from public.transactions t
  where t.business_id = p_business and t.deleted_at is null and t.type in ('income','expense')
    and t.transaction_date between p_from and p_to and (p_branch is null or t.branch_id = p_branch)
    and (p_basis = 'cash' or t.source not in ('receivable_payment','payable_payment'))
  union all
  select r.issue_date, 'income', r.category_id, c.name, r.total_amount from public.receivables r join public.customers c on c.id = r.customer_id
  where p_basis = 'accrual' and r.business_id = p_business and r.deleted_at is null
    and r.issue_date between p_from and p_to and (p_branch is null or r.branch_id = p_branch)
  union all
  select r.issue_date, 'expense', r.category_id, s.name, r.total_amount from public.payables r join public.suppliers s on s.id = r.supplier_id
  where p_basis = 'accrual' and r.business_id = p_business and r.deleted_at is null
    and r.issue_date between p_from and p_to and (p_branch is null or r.branch_id = p_branch)
$$;

create function public.report_categories(p_business uuid, p_basis public.accounting_basis, p_from date, p_to date, p_branch uuid default null)
returns table (kind public.category_kind, category_id uuid, name text, statement_group text, amount numeric, entries bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require(p_business, 'reports.read');
  return query select l.kind, l.category_id, c.name, c.statement_group, sum(l.amount), count(*)
  from private.profit_lines(p_business, p_basis, p_from, p_to, p_branch) l join public.categories c on c.id = l.category_id
  group by 1,2,3,4 order by 5 desc;
end $$;

create function public.report_profit_series(p_business uuid, p_basis public.accounting_basis, p_from date, p_to date, p_grain text, p_branch uuid default null)
returns table (bucket date, income numeric, expense numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require(p_business, 'reports.read');
  if p_grain not in ('day','week','month','year') or p_to < p_from or p_to - p_from > 4000 then raise exception 'Invalid date range.' using errcode='P0001'; end if;
  return query
  select g::date, coalesce(sum(l.amount) filter (where l.kind = 'income'),0), coalesce(sum(l.amount) filter (where l.kind = 'expense'),0)
  from generate_series(date_trunc(p_grain, p_from::timestamp), p_to::timestamp, ('1 ' || p_grain)::interval) g
  left join private.profit_lines(p_business, p_basis, p_from, p_to, p_branch) l on date_trunc(p_grain, l.d::timestamp) = g
  group by g order by g;
end $$;

create function public.report_cash_series(p_business uuid, p_from date, p_to date, p_grain text)
returns table (bucket date, inflow numeric, outflow numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require(p_business, 'reports.read');
  if p_grain not in ('day','week','month','year') or p_to < p_from or p_to - p_from > 4000 then raise exception 'Invalid date range.' using errcode='P0001'; end if;
  return query
  select g::date, coalesce(sum(l.amount) filter (where l.direction = 'debit'),0), coalesce(sum(l.amount) filter (where l.direction = 'credit'),0)
  from generate_series(date_trunc(p_grain, p_from::timestamp), p_to::timestamp, ('1 ' || p_grain)::interval) g
  left join (select e.entry_date, e.direction, e.amount from public.ledger_entries e join public.transactions t on t.id = e.transaction_id
     where e.business_id = p_business and t.type <> 'transfer' and e.entry_date between p_from and p_to) l
    on date_trunc(p_grain, l.entry_date::timestamp) = g
  group by g order by g;
end $$;

-- Cash flow statement: opening + movements = closing, straight from the ledger.
create function public.report_cash_flow(p_business uuid, p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_open numeric; v_new numeric; v_close numeric; v_ops jsonb; v_inv numeric;
begin
  perform private.require(p_business, 'reports.read');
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

create function public.report_summary(p_business uuid, p_basis public.accounting_basis, p_from date, p_to date, p_branch uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v jsonb; v_today date := private.business_today(p_business); v_len int := p_to - p_from + 1; pf date; pt date;
begin
  perform private.require(p_business, 'reports.read');
  -- A period starting on the 1st compares with the same number of days one month (or year) earlier.
  if p_from = date_trunc('year', p_from)::date and v_len > 31 then
    pf := (p_from - interval '1 year')::date; pt := (p_to - interval '1 year')::date;
  elsif p_from = date_trunc('month', p_from)::date and p_to <= (p_from + interval '1 month')::date - 1 then
    pf := (p_from - interval '1 month')::date;
    pt := case when p_to = (p_from + interval '1 month')::date - 1 then p_from - 1 else least((p_to - interval '1 month')::date, p_from - 1) end;
  else pf := p_from - v_len; pt := p_from - 1; end if;
  select jsonb_build_object(
    'income', coalesce(sum(amount) filter (where kind='income' and d >= p_from),0),
    'expense', coalesce(sum(amount) filter (where kind='expense' and d >= p_from),0),
    'prev_income', coalesce(sum(amount) filter (where kind='income' and d between pf and pt),0),
    'prev_expense', coalesce(sum(amount) filter (where kind='expense' and d between pf and pt),0)) into v
  from private.profit_lines(p_business, p_basis, pf, p_to, p_branch);
  return v || jsonb_build_object('prev_from', pf, 'prev_to', pt,
    'cash_balance', (select coalesce(sum(current_balance),0) from public.financial_accounts where business_id = p_business),
    'receivables', (select coalesce(sum(total_amount - amount_paid),0) from public.receivables where business_id = p_business and deleted_at is null),
    'receivables_overdue', (select coalesce(sum(total_amount - amount_paid),0) from public.receivables where business_id = p_business and deleted_at is null and due_date < v_today),
    'payables', (select coalesce(sum(total_amount - amount_paid),0) from public.payables where business_id = p_business and deleted_at is null),
    'payables_overdue', (select coalesce(sum(total_amount - amount_paid),0) from public.payables where business_id = p_business and deleted_at is null and due_date < v_today),
    'asset_value', (select coalesce(sum(current_value),0) from public.assets where business_id = p_business and deleted_at is null),
    'avg_monthly_expense_3m', (select round(coalesce(sum(amount),0)/3,2) from private.profit_lines(p_business, 'cash',
        (date_trunc('month', v_today) - interval '3 months')::date, (date_trunc('month', v_today))::date - 1, null) where kind = 'expense'),
    'today', v_today);
end $$;

-- Debt position as of a date, rebuilt from payments so past dates stay correct.
create function public.report_outstanding(p_business uuid, p_kind text, p_from date, p_to date)
returns table (id uuid, contact text, number text, issue_date date, due_date date, total numeric, paid numeric, remaining numeric, days_overdue int)
language plpgsql stable security definer set search_path = '' as $$
declare v_asof date := least(p_to, private.business_today(p_business));
begin
  perform private.require(p_business, 'reports.read');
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

create function public.report_parties(p_business uuid, p_basis public.accounting_basis, p_from date, p_to date)
returns table (kind public.category_kind, name text, amount numeric, entries bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require(p_business, 'reports.read');
  if not private.has_feature(p_business, 'advanced_analytics') then raise exception 'Your current plan does not include this. Upgrade to continue.' using errcode='P0001', hint='plan'; end if;
  return query select l.kind, l.party, sum(l.amount), count(*) from private.profit_lines(p_business, p_basis, p_from, p_to, null) l
  where l.party is not null group by 1,2 order by 3 desc limit 40;
end $$;

-- All businesses the caller owns, side by side (Enterprise).
create function public.report_consolidated(p_basis public.accounting_basis, p_from date, p_to date)
returns table (business_id uuid, name text, currency text, income numeric, expense numeric, cash numeric, receivables numeric, payables numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(((private.effective_plan(auth.uid())).features->>'consolidated')::boolean,false)
     or exists (select 1 from public.profiles where id = auth.uid() and suspended_at is not null) then
    raise exception 'Your current plan does not include this. Upgrade to continue.' using errcode='P0001', hint='plan'; end if;
  return query select b.id, b.name, b.currency,
    (select coalesce(sum(amount),0) from private.profit_lines(b.id, p_basis, p_from, p_to, null) where kind='income'),
    (select coalesce(sum(amount),0) from private.profit_lines(b.id, p_basis, p_from, p_to, null) where kind='expense'),
    (select coalesce(sum(current_balance),0) from public.financial_accounts a where a.business_id = b.id),
    (select coalesce(sum(total_amount-amount_paid),0) from public.receivables r where r.business_id = b.id and r.deleted_at is null),
    (select coalesce(sum(total_amount-amount_paid),0) from public.payables r where r.business_id = b.id and r.deleted_at is null)
  from public.businesses b where b.owner_id = auth.uid() and b.deleted_at is null and not b.is_demo order by b.created_at;
end $$;
