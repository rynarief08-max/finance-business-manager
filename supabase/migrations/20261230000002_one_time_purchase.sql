-- One product, paid once. The four monthly plans are gone: an account either has the full version or it does not.
-- supabase/tests/purchase.sql covers this file.

-- An empty end date means the purchase does not expire.
alter table public.subscriptions alter column period_end drop not null;

-- 'free' stays as the row that describes what an account can do before it buys.
update public.subscription_plans set name = 'Not purchased', description = 'What an account can do before it buys' where code = 'free';
-- Not for sale until a price is chosen in /admin/product; the amount here is only a starting value.
insert into public.subscription_plans (code, name, description, price, max_businesses, max_transactions_per_month, ai_monthly_quota, features, is_active, sort_order)
select 'full', 'Full version', 'Every feature, for every business you own', 299000, null, null, 100, features, false, 1 from public.subscription_plans where code = 'enterprise';

-- Unpaid invoices for a monthly plan can no longer be paid. Plans nobody ever used are removed; the rest stay for their history,
-- and a month that was already paid runs until its own end date.
update public.invoices i set status = 'expired' from public.subscription_plans p where p.id = i.plan_id and p.code in ('pro','business','enterprise') and i.status = 'pending';
update public.subscription_plans set is_active = false where code in ('pro','business','enterprise');
delete from public.subscription_plans p where code in ('pro','business','enterprise')
  and not exists (select 1 from public.subscriptions s where p.id in (s.plan_id, s.next_plan_id)) and not exists (select 1 from public.invoices i where i.plan_id = p.id);

create or replace function private.effective_plan(p_user uuid) returns public.subscription_plans
language sql stable security definer set search_path = '' as $$
  select x from (
    select p as x, case p.code when 'full' then 'infinity'::numeric else p.price end as rank from public.subscriptions s join public.subscription_plans p on p.id = s.plan_id
    where s.user_id = p_user and s.status = 'active' and now() >= s.period_start and (s.period_end is null or now() < s.period_end)
    union all
    select p, -1 from public.subscription_plans p where p.code = 'free'
  ) q order by rank desc limit 1
$$;

-- ---------------------------------------------------------------- buying
drop function public.create_subscription_invoice(text);
drop function public.schedule_plan_change(text);
drop function public.my_subscription();

create function public.create_purchase_invoice() returns public.invoices language plpgsql security definer set search_path = '' as $$
declare u uuid := private.active_user(); p public.subscription_plans; v public.invoices;
begin
  perform pg_advisory_xact_lock(hashtextextended('bill' || u::text, 0));
  if (private.effective_plan(u)).code = 'full' then raise exception 'You already own the full version.' using errcode='P0001'; end if;
  select * into p from public.subscription_plans where code = 'full' and is_active;
  if not found then raise exception 'The full version is not for sale yet.' using errcode='P0001'; end if;
  select * into v from public.invoices where user_id = u and plan_id = p.id and amount = p.price and status = 'pending' and expires_at > now() + interval '1 hour' order by created_at desc limit 1;
  if found then return v; end if;
  insert into public.invoices (order_id, user_id, plan_id, kind, plan_price, amount)
  values ('FBM-' || to_char(now(),'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)), u, p.id, 'new', p.price, p.price) returning * into v;
  return v;
end $$;

create function public.my_purchase() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('plan', to_jsonb(private.effective_plan(auth.uid())),
    'bought_at', (select min(s.period_start) from public.subscriptions s join public.subscription_plans p on p.id = s.plan_id
       where s.user_id = auth.uid() and s.status = 'active' and s.period_end is null and p.code = 'full'),
    'ai_used', (select count(*) from public.ai_usage_logs where owner_id = auth.uid() and status <> 'failed' and created_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'))
$$;

-- Called only by the verified payment webhook (service role). Safe to call any number of times.
-- Every paid invoice gets its own purchase row, so refunding a payment made twice by mistake leaves the other one in force.
create or replace function public.apply_invoice_payment(p_order text, p_status text, p_amount numeric, p_event_key text, p_txn text, p_type text, p_payload jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare i public.invoices; pl public.subscription_plans; v_owned boolean; v_sub uuid; v_result text;
begin
  select * into i from public.invoices where order_id = p_order for update;
  if not found then return 'unknown_order'; end if;
  insert into public.payment_events (provider, event_key, order_id, status, payload) values ('midtrans', p_event_key, p_order, p_status, p_payload) on conflict do nothing;
  if not found then return 'duplicate'; end if;

  -- A card payment cancelled after it was captured is a refund.
  if p_status = 'failed' and i.status = 'paid' and p_payload->>'transaction_status' = 'cancel' then p_status := 'refunded'; end if;

  if p_status = 'paid' then
    select * into pl from public.subscription_plans where id = i.plan_id;
    if p_amount is distinct from i.amount then v_result := 'amount_mismatch';
    elsif i.status in ('paid','refunded') then v_result := 'already_' || i.status;
    elsif pl.code <> 'full' then v_result := 'retired_plan';
    else
      perform pg_advisory_xact_lock(hashtextextended('bill' || i.user_id::text, 0));
      v_owned := (private.effective_plan(i.user_id)).code = 'full';
      insert into public.subscriptions (user_id, plan_id, price_paid, period_start, period_end) values (i.user_id, i.plan_id, i.amount, now(), null) returning id into v_sub;
      update public.invoices set status = 'paid', paid_at = now(), subscription_id = v_sub, provider_transaction_id = p_txn, payment_type = p_type where id = i.id;
      if v_owned then v_result := 'paid_twice';
      else
        perform private.notify(i.user_id, null, 'subscription', 'The full version is active', 'Payment received. There is nothing more to pay.', '/billing', 'paid:' || i.id);
        v_result := 'activated';
      end if;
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

-- ---------------------------------------------------------------- nothing expires, so no renewal reminders
create or replace function public.refresh_notifications(p_business uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if private.membership(p_business) is null or (private.membership(p_business)).id is null then return; end if;
  perform private.refresh_business(p_business);
end $$;
create or replace function public.refresh_all_notifications() returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select id from public.businesses where deleted_at is null and not is_demo loop perform private.refresh_business(r.id); n := n + 1; end loop;
  delete from public.notifications where created_at < now() - interval '90 days';
  update public.ai_usage_logs set status = 'failed' where status = 'running' and created_at < now() - interval '1 hour';
  delete from public.error_logs where created_at < now() - interval '90 days';
  delete from private.rate_limits where window_start < now() - interval '1 day';
  return n;
end $$;
drop function private.refresh_subscription(uuid);

-- ---------------------------------------------------------------- administration
create or replace function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return jsonb_build_object('users', (select count(*) from public.profiles), 'suspended', (select count(*) from public.profiles where suspended_at is not null),
    'businesses', (select count(*) from public.businesses where deleted_at is null and not is_demo),
    'buyers', (select count(distinct user_id) from public.subscriptions where status = 'active' and period_end is null),
    'revenue_total', (select coalesce(sum(amount),0) from public.invoices where status = 'paid'),
    'revenue_month', (select coalesce(sum(amount),0) from public.invoices where status = 'paid' and paid_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'),
    'open_tickets', (select count(*) from public.support_tickets where status in ('open','in_progress')),
    'revenue_series', (select jsonb_agg(jsonb_build_object('month', m::date, 'amount', (select coalesce(sum(amount),0) from public.invoices where status='paid'
        and date_trunc('month', paid_at at time zone 'Asia/Jakarta') = m)) order by m)
      from generate_series(date_trunc('month', now() at time zone 'Asia/Jakarta') - interval '11 months', date_trunc('month', now() at time zone 'Asia/Jakarta'), interval '1 month') m));
end $$;

drop function public.admin_subscriptions(text, int, int);
create function public.admin_purchases(p_state text, p_limit int, p_offset int)
returns table (id uuid, email text, product text, price_paid numeric, bought_at timestamptz, state text, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query select q.*, count(*) over () from (
    select s.id, p.email, l.name, s.price_paid, s.period_start, case when s.status <> 'active' then s.status when s.period_end <= now() then 'expired' else 'active' end as state
    from public.subscriptions s join public.profiles p on p.id = s.user_id join public.subscription_plans l on l.id = s.plan_id) q
  where coalesce(p_state,'') = '' or q.state = p_state order by q.period_start desc, q.id limit least(p_limit,100) offset p_offset;
end $$;

-- ---------------------------------------------------------------- messages that named a plan
do $$
declare r record; d text; n text;
begin
  for r in select * from (values
    ('private.require(uuid,text)', 'Your current plan does not include this. Upgrade to continue.', 'This is part of the full version. Buy it once to continue.'),
    ('private.require_feature(uuid,text[])', 'Your current plan does not include this. Upgrade to continue.', 'This is part of the full version. Buy it once to continue.'),
    ('public.report_parties(uuid,public.accounting_basis,date,date)', 'Your current plan does not include this. Upgrade to continue.', 'This is part of the full version. Buy it once to continue.'),
    ('public.report_consolidated(public.accounting_basis,date,date)', 'Your current plan does not include this. Upgrade to continue.', 'This is part of the full version. Buy it once to continue.'),
    ('private.check_quota(uuid)', 'You have used all % transactions included this month. Upgrade to record more.', 'You have used all % free transactions this month. Buy the full version to record more.'),
    ('public.create_business(jsonb)', 'Your plan includes % business. Upgrade to the Business plan to add more.', 'A free account includes % business. Buy the full version to add more.'),
    ('private.check_modules(uuid,public.member_role,text[],uuid)', 'needs the Enterprise plan.', 'needs the full version.'),
    ('public.accept_invitation(uuid)', 'This business''''s plan no longer includes team members.', 'Team members need the full version. Ask the owner to buy it.'),
    ('public.admin_update_plan(uuid,jsonb)', 'The Free plan must stay free.', 'An account that has not bought anything pays nothing.'),
    ('public.admin_update_plan(uuid,jsonb)', 'Paid plans must cost at least Rp1.000.', 'The price must be at least Rp1.000.'),
    -- The monthly AI limit also applies after buying, so it must not offer the purchase page.
    ('public.ai_begin(uuid,text)', ', hint=''plan''', '')) v(fn, old, new)
  loop
    d := pg_get_functiondef(r.fn::regprocedure); n := replace(d, r.old, r.new);
    if n = d then raise exception 'Text not found in %', r.fn; end if;
    execute n;
  end loop;
end $$;

revoke execute on function public.create_purchase_invoice(), public.my_purchase(), public.admin_purchases(text, int, int) from public, anon;
grant execute on function public.create_purchase_invoice(), public.my_purchase(), public.admin_purchases(text, int, int) to authenticated, service_role;
