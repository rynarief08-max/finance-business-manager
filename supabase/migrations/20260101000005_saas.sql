-- Businesses, members, billing, notifications, AI quota, support and platform administration.

create function private.active_user() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid() and suspended_at is null) then
    raise exception 'You do not have permission to do this.' using errcode='P0001'; end if;
  return auth.uid();
end $$;

create function private.new_business(p_user uuid, p jsonb, p_demo boolean) returns uuid language plpgsql set search_path = '' as $$
declare v uuid;
begin
  insert into public.businesses (owner_id, name, category, business_type, address, phone, currency, timezone, is_demo, onboarding_completed)
  values (p_user, trim(p->>'name'), p->>'category', p->>'business_type', nullif(p->>'address',''), nullif(p->>'phone',''), coalesce(nullif(p->>'currency',''),'IDR'),
    coalesce(nullif(p->>'timezone',''),'Asia/Jakarta'), p_demo, p_demo) returning id into v;
  insert into public.business_members (business_id, user_id, role) values (v, p_user, 'owner');
  insert into public.categories (business_id, kind, name, statement_group, is_default) values
    (v,'income','Product Sales','revenue',true),(v,'income','Service Revenue','revenue',true),(v,'income','Commission','revenue',true),
    (v,'income','Investment Income','other_income',true),(v,'income','Other Income','other_income',true),
    (v,'expense','Inventory Purchases','cogs',true),(v,'expense','Operational Costs','operating',true),(v,'expense','Employee Salaries','operating',true),
    (v,'expense','Rent','operating',true),(v,'expense','Electricity','operating',true),(v,'expense','Internet','operating',true),
    (v,'expense','Transportation','operating',true),(v,'expense','Marketing','operating',true),(v,'expense','Equipment','operating',true),
    (v,'expense','Taxes','tax',true),(v,'expense','Other Expenses','operating',true);
  return v;
end $$;

create function public.create_business(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := private.active_user(); v_max int; v_dup uuid;
begin
  if nullif(trim(p->>'name'),'') is null then raise exception 'Business name is required.' using errcode='P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('biz' || u::text, 0));
  -- A double submit returns the business just created.
  select id into v_dup from public.businesses where owner_id = u and name = trim(p->>'name') and deleted_at is null and not is_demo and created_at > now() - interval '1 minute';
  if found then return v_dup; end if;
  v_max := (private.effective_plan(u)).max_businesses;
  if v_max is not null and (select count(*) from public.businesses where owner_id = u and deleted_at is null and not is_demo) >= v_max then
    raise exception 'Your plan includes % business. Upgrade to the Business plan to add more.', v_max using errcode='P0001', hint='plan'; end if;
  return private.new_business(u, p, false);
end $$;

create function public.delete_business(p_business uuid, p_name text) returns void language plpgsql security definer set search_path = '' as $$
declare b public.businesses;
begin
  select * into b from public.businesses where id = p_business and owner_id = private.active_user() and deleted_at is null;
  if not found then raise exception 'You do not have permission to do this.' using errcode='P0001'; end if;
  if trim(p_name) is distinct from b.name then raise exception 'Type the business name exactly to confirm.' using errcode='P0001'; end if;
  update public.businesses set deleted_at = now() where id = p_business;
end $$;

-- Everything the interface needs to know about the caller's position in a business.
create function public.business_context(p_business uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare m public.business_members := private.membership(p_business); b public.businesses; pl public.subscription_plans; acts text[]; perms text[];
begin
  select * into b from public.businesses where id = p_business and deleted_at is null;
  if m.id is null or b.id is null then return null; end if;
  pl := private.effective_plan(b.owner_id);
  acts := array['income.create','tx.read','tx.read_own','tx.write','accounts.read','accounts.write','categories.write','contacts.read','contacts.write',
    'receivables.read','receivables.write','payables.read','payables.write','assets.read','assets.write','reports.read','export','ai.use','activity.read',
    'members.manage','settings.manage','billing.manage','branches.write'];
  select coalesce(array_agg(a),'{}') into perms from unnest(acts) a where private.denial(m, a) is null;
  return jsonb_build_object('business', to_jsonb(b), 'role', m.role, 'branch_id', m.branch_id, 'permissions', perms,
    'plan', jsonb_build_object('code',pl.code,'name',pl.name,'features',pl.features,'max_transactions',pl.max_transactions_per_month,'ai_quota',pl.ai_monthly_quota),
    'usage', jsonb_build_object('transactions', private.month_usage(p_business)),
    'writable', private.within_business_limit(p_business), 'today', private.today(b.timezone));
end $$;

create function public.my_workspaces() returns table (id uuid, name text, role public.member_role, is_demo boolean, onboarding_completed boolean, logo_path text)
language sql stable security definer set search_path = '' as $$
  select b.id, b.name, m.role, b.is_demo, b.onboarding_completed, b.logo_path from public.business_members m join public.businesses b on b.id = m.business_id
  where m.user_id = auth.uid() and b.deleted_at is null order by b.is_demo, b.created_at
$$;

-- ---------------------------------------------------------------- employees
create function private.notify(p_user uuid, p_business uuid, p_type text, p_title text, p_body text, p_link text, p_key text) returns void language sql set search_path = '' as $$
  insert into public.notifications (user_id, business_id, type, title, body, link, dedupe_key) values (p_user, p_business, p_type, p_title, p_body, p_link, p_key)
  on conflict (user_id, dedupe_key) do nothing
$$;

create function private.check_modules(p_business uuid, p_role public.member_role, p_modules text[], p_branch uuid) returns void language plpgsql set search_path = '' as $$
begin
  if p_role = 'owner' then raise exception 'A business has one owner.' using errcode='P0001'; end if;
  if p_modules is not null and p_role <> 'viewer' and not private.has_feature(p_business,'access_control') then
    raise exception 'Custom access for this role needs the Enterprise plan.' using errcode='P0001', hint='plan'; end if;
  if p_branch is not null and not private.has_feature(p_business,'branches') then
    raise exception 'Branch access needs the Enterprise plan.' using errcode='P0001', hint='plan'; end if;
end $$;

create function public.invite_member(p_business uuid, p_email text, p_role public.member_role, p_modules text[] default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid; u uuid; v_name text;
begin
  perform private.require(p_business, 'members.manage');
  perform private.check_modules(p_business, p_role, p_modules, null);
  p_email := lower(trim(p_email));
  if p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter a valid email address.' using errcode='P0001'; end if;
  if exists (select 1 from public.business_members m join public.profiles q on q.id = m.user_id where m.business_id = p_business and lower(q.email) = p_email) then
    raise exception 'This person is already on the team.' using errcode='P0001'; end if;
  insert into public.invitations (business_id, email, role, modules, invited_by) values (p_business, p_email, p_role, p_modules, auth.uid())
  on conflict (business_id, email) where status = 'pending' do update set role = excluded.role, modules = excluded.modules, expires_at = now() + interval '7 days'
  returning id into v;
  select id into u from public.profiles where lower(email) = p_email limit 1;
  select name into v_name from public.businesses where id = p_business;
  if u is not null then perform private.notify(u, null, 'invitation', 'You are invited to ' || v_name, 'Join as ' || p_role || '.', '/invite/' || v, 'invite:' || v); end if;
  return v;
end $$;

create function public.revoke_invitation(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare i public.invitations;
begin
  select * into i from public.invitations where id = p_id and status = 'pending' for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  if private.membership(i.business_id) is null or (private.membership(i.business_id)).role <> 'owner' then raise exception 'You do not have permission to do this.' using errcode='P0001'; end if;
  update public.invitations set status = 'revoked' where id = p_id;
end $$;

-- An invitation is claimed by proving control of the invited address, so the link itself is not a secret.
create function public.get_invitation(p_id uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('business', b.name, 'role', i.role, 'status', case when i.status = 'pending' and i.expires_at < now() then 'expired' else i.status end, 'business_id', b.id)
  from public.invitations i join public.businesses b on b.id = i.business_id and b.deleted_at is null
  join auth.users u on u.id = auth.uid() and lower(u.email) = i.email where i.id = p_id
$$;
create function public.accept_invitation(p_id uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare i public.invitations; u uuid := private.active_user();
begin
  select * into i from public.invitations where id = p_id for update;
  if not found or not exists (select 1 from auth.users where id = u and lower(email) = i.email and email_confirmed_at is not null) then
    raise exception 'This invitation is for a different email address.' using errcode='P0001'; end if;
  if i.status = 'accepted' then return i.business_id; end if;
  if i.status <> 'pending' or i.expires_at < now() then raise exception 'This invitation is no longer valid. Ask the owner for a new one.' using errcode='P0001'; end if;
  if not private.has_feature(i.business_id,'multi_user') then raise exception 'This business''s plan no longer includes team members.' using errcode='P0001'; end if;
  insert into public.business_members (business_id, user_id, role, modules) values (i.business_id, u, i.role, i.modules) on conflict (business_id, user_id) do nothing;
  update public.invitations set status = 'accepted' where id = p_id;
  perform private.notify(i.invited_by, i.business_id, 'invitation', private.display_name(u) || ' joined your team', 'Role: ' || i.role, '/b/' || i.business_id || '/employees', 'joined:' || i.id);
  return i.business_id;
end $$;

create function public.list_members(p_business uuid) returns table (id uuid, user_id uuid, name text, email text, role public.member_role, modules text[], branch_id uuid, joined_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if (private.membership(p_business)).role is distinct from 'owner' then raise exception 'You do not have permission to do this.' using errcode='P0001'; end if;
  return query select m.id, m.user_id, q.full_name, q.email, m.role, m.modules, m.branch_id, m.created_at from public.business_members m join public.profiles q on q.id = m.user_id
  where m.business_id = p_business order by m.role, m.created_at;
end $$;

create function public.update_member(p_id uuid, p_role public.member_role, p_modules text[], p_branch uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.business_members;
begin
  select * into m from public.business_members where id = p_id for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  perform private.require(m.business_id, 'members.manage');
  if m.role = 'owner' then raise exception 'The owner''s role cannot be changed.' using errcode='P0001'; end if;
  perform private.check_modules(m.business_id, p_role, p_modules, p_branch);
  update public.business_members set role = p_role, modules = p_modules, branch_id = p_branch where id = p_id;
end $$;

create function public.remove_member(p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m public.business_members;
begin
  select * into m from public.business_members where id = p_id for update;
  if not found or m.role = 'owner' or not (m.user_id = auth.uid() or coalesce((private.membership(m.business_id)).role = 'owner', false)) then
    raise exception 'You do not have permission to do this.' using errcode='P0001'; end if;
  delete from public.business_members where id = p_id;
end $$;

-- ---------------------------------------------------------------- notifications
create function private.on_transaction() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if new.source = 'demo' then return null; end if;
  for r in select user_id from public.business_members where business_id = new.business_id and role in ('owner','admin') and user_id <> new.created_by loop
    perform private.notify(r.user_id, new.business_id, 'transaction', 'New ' || replace(new.type::text,'_',' ') || ' recorded',
      private.display_name(new.created_by) || ': ' || new.description, '/b/' || new.business_id || '/transactions?view=' || new.id, 'tx:' || new.id);
  end loop;
  return null;
end $$;
create trigger notify_transaction after insert on public.transactions for each row execute function private.on_transaction();

create function private.refresh_business(p_business uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r record; m record; t date := private.business_today(p_business); base text := '/b/' || p_business;
begin
  for m in select x.*, private.denial(x,'receivables.read') is null as ar, private.denial(x,'payables.read') is null as ap, private.denial(x,'reports.read') is null as rep
           from public.business_members x where x.business_id = p_business loop
    if m.ar then for r in select v.id, v.number, v.due_date, c.name from public.receivables v join public.customers c on c.id = v.customer_id
        where v.business_id = p_business and v.deleted_at is null and v.amount_paid < v.total_amount and v.due_date <= t + 3 loop
      if r.due_date < t then perform private.notify(m.user_id, p_business, 'overdue', 'Overdue receivable: ' || r.name, r.number || ' was due ' || to_char(r.due_date,'DD/MM/YYYY'), base||'/receivables?view='||r.id, 'ar-over:'||r.id||':'||r.due_date);
      else perform private.notify(m.user_id, p_business, 'receivable_due', 'Receivable due soon: ' || r.name, r.number || ' is due ' || to_char(r.due_date,'DD/MM/YYYY'), base||'/receivables?view='||r.id, 'ar-due:'||r.id||':'||r.due_date); end if;
    end loop; end if;
    if m.ap then for r in select v.id, v.number, v.due_date, c.name from public.payables v join public.suppliers c on c.id = v.supplier_id
        where v.business_id = p_business and v.deleted_at is null and v.amount_paid < v.total_amount and v.due_date <= t + 3 loop
      if r.due_date < t then perform private.notify(m.user_id, p_business, 'overdue', 'Overdue bill: ' || r.name, r.number || ' was due ' || to_char(r.due_date,'DD/MM/YYYY'), base||'/payables?view='||r.id, 'ap-over:'||r.id||':'||r.due_date);
      else perform private.notify(m.user_id, p_business, 'payable_due', 'Bill due soon: ' || r.name, r.number || ' is due ' || to_char(r.due_date,'DD/MM/YYYY'), base||'/payables?view='||r.id, 'ap-due:'||r.id||':'||r.due_date); end if;
    end loop; end if;
    -- Unusual: this month is already 50% above the average of the previous three months.
    if m.rep then for r in
      select c.id, c.name, sum(x.amount) filter (where x.transaction_date >= date_trunc('month',t)) cur, sum(x.amount) filter (where x.transaction_date < date_trunc('month',t))/3 av
      from public.transactions x join public.categories c on c.id = x.category_id
      where x.business_id = p_business and x.deleted_at is null and x.type = 'expense' and x.transaction_date >= date_trunc('month',t) - interval '3 months' and x.transaction_date <= t
      group by 1,2 loop
      if r.av > 0 and r.cur > r.av * 1.5 then perform private.notify(m.user_id, p_business, 'expense_spike', r.name || ' spending is unusually high',
        'This month is ' || round((r.cur/r.av - 1)*100) || '% above your three-month average.', base||'/expenses?category='||r.id, 'spike:'||r.id||':'||to_char(t,'YYYYMM')); end if;
    end loop; end if;
  end loop;
end $$;

create function private.refresh_subscription(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  select x.id, x.period_end, p.name into s from public.subscriptions x join public.subscription_plans p on p.id = x.plan_id
  where x.user_id = p_user and x.status = 'active' order by x.period_end desc limit 1;
  if found and s.period_end between now() - interval '7 days' and now() + interval '7 days' then
    if s.period_end > now() then perform private.notify(p_user, null, 'subscription', s.name || ' plan ends ' || to_char(s.period_end at time zone 'Asia/Jakarta','DD/MM/YYYY'), 'Renew to keep your features.', '/billing', 'sub-soon:'||s.id);
    else perform private.notify(p_user, null, 'subscription', s.name || ' plan has ended', 'You are now on the Free plan.', '/billing', 'sub-end:'||s.id); end if;
  end if;
end $$;

create function public.refresh_notifications(p_business uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if private.membership(p_business) is null or (private.membership(p_business)).id is null then return; end if;
  perform private.refresh_business(p_business);
  perform private.refresh_subscription(private.active_user());
end $$;
create function public.refresh_all_notifications() returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select id from public.businesses where deleted_at is null and not is_demo loop perform private.refresh_business(r.id); n := n + 1; end loop;
  for r in select distinct user_id from public.subscriptions where period_end > now() - interval '7 days' loop perform private.refresh_subscription(r.user_id); end loop;
  delete from public.notifications where created_at < now() - interval '90 days';
  delete from public.error_logs where created_at < now() - interval '90 days';
  delete from private.rate_limits where window_start < now() - interval '1 day';
  return n;
end $$;

-- ---------------------------------------------------------------- billing
create function public.create_subscription_invoice(p_plan text) returns public.invoices language plpgsql security definer set search_path = '' as $$
declare u uuid := private.active_user(); np public.subscription_plans; cp public.subscription_plans; v public.invoices; v_credit numeric := 0; v_kind text;
begin
  perform pg_advisory_xact_lock(hashtextextended('bill' || u::text, 0));
  select * into np from public.subscription_plans where code = p_plan and is_active and price > 0;
  if not found then raise exception 'Choose a paid plan.' using errcode='P0001'; end if;
  cp := private.effective_plan(u);
  if cp.price = 0 then v_kind := 'new';
  elsif np.price > cp.price then
    v_kind := 'upgrade';
    -- Unused days on the current period(s) come off the first payment.
    select coalesce(floor(sum(s.price_paid * extract(epoch from s.period_end - greatest(now(), s.period_start)) / nullif(extract(epoch from s.period_end - s.period_start),0))),0)
    into v_credit from public.subscriptions s where s.user_id = u and s.status = 'active' and s.period_end > now();
    v_credit := least(v_credit, np.price - 1000);
  else v_kind := 'renewal'; end if;
  select * into v from public.invoices where user_id = u and plan_id = np.id and kind = v_kind and status = 'pending' and expires_at > now() + interval '1 hour' order by created_at desc limit 1;
  if found then return v; end if;
  insert into public.invoices (order_id, user_id, plan_id, kind, plan_price, credit, amount)
  values ('FBM-' || to_char(now(),'YYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)), u, np.id, v_kind, np.price, v_credit, np.price - v_credit) returning * into v;
  return v;
end $$;

-- Called only by the verified payment webhook (service role). Safe to call any number of times.
create function public.apply_invoice_payment(p_order text, p_status text, p_amount numeric, p_event_key text, p_txn text, p_type text, p_payload jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare i public.invoices; pl public.subscription_plans; cp public.subscription_plans; v_start timestamptz; v_end timestamptz; v_sub uuid; v_result text;
begin
  select * into i from public.invoices where order_id = p_order for update;
  if not found then return 'unknown_order'; end if;
  insert into public.payment_events (provider, event_key, order_id, status, payload) values ('midtrans', p_event_key, p_order, p_status, p_payload) on conflict do nothing;
  if not found then return 'duplicate'; end if;

  if p_status = 'paid' then
    if p_amount is distinct from i.amount then v_result := 'amount_mismatch';
    elsif i.status in ('paid','refunded') then v_result := 'already_' || i.status;
    else
      perform pg_advisory_xact_lock(hashtextextended('bill' || i.user_id::text, 0));
      select * into pl from public.subscription_plans where id = i.plan_id;
      cp := private.effective_plan(i.user_id);
      if cp.price > 0 and pl.price > cp.price then
        update public.subscriptions set status = 'replaced', period_end = greatest(period_start, now()) where user_id = i.user_id and status = 'active' and period_end > now();
        v_start := now();
      else
        select greatest(now(), max(period_end)) into v_start from public.subscriptions where user_id = i.user_id and status = 'active' and period_end > now();
        v_start := coalesce(v_start, now());
        update public.subscriptions set cancel_at_period_end = false, next_plan_id = null where user_id = i.user_id and status = 'active' and period_end > now();
      end if;
      v_end := v_start + interval '1 month';
      insert into public.subscriptions (user_id, plan_id, price_paid, period_start, period_end) values (i.user_id, i.plan_id, i.plan_price, v_start, v_end) returning id into v_sub;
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

create function public.schedule_plan_change(p_plan text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := private.active_user(); np public.subscription_plans; cp public.subscription_plans := private.effective_plan(u);
begin
  select * into np from public.subscription_plans where code = p_plan;
  if not found or cp.price = 0 or np.price > cp.price then raise exception 'This change is not available.' using errcode='P0001'; end if;
  update public.subscriptions set cancel_at_period_end = (np.price = 0), next_plan_id = case when np.price > 0 and np.id <> cp.id then np.id end
  where user_id = u and status = 'active' and period_end > now();
end $$;

create function public.my_subscription() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('plan', to_jsonb(private.effective_plan(auth.uid())),
    'current', (select to_jsonb(s) || jsonb_build_object('next_plan', n.code) from public.subscriptions s left join public.subscription_plans n on n.id = s.next_plan_id
       where s.user_id = auth.uid() and s.status = 'active' and s.period_start <= now() and s.period_end > now() order by s.period_start desc limit 1),
    'paid_until', (select max(period_end) from public.subscriptions where user_id = auth.uid() and status = 'active' and period_end > now()),
    'ai_used', (select count(*) from public.ai_usage_logs where owner_id = auth.uid() and status <> 'failed' and created_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'))
$$;

-- ---------------------------------------------------------------- AI quota
create function public.ai_begin(p_business uuid, p_question text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid; v_owner uuid; v_quota int; v_used int;
begin
  perform private.require(p_business, 'ai.use');
  select owner_id into v_owner from public.businesses where id = p_business;
  perform pg_advisory_xact_lock(hashtextextended('ai' || v_owner::text, 0));
  v_quota := (private.effective_plan(v_owner)).ai_monthly_quota;
  select count(*) into v_used from public.ai_usage_logs where owner_id = v_owner and status <> 'failed'
    and created_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
  if v_used >= v_quota then raise exception 'You have used all % AI questions for this month.', v_quota using errcode='P0001', hint='plan'; end if;
  insert into public.ai_usage_logs (business_id, owner_id, user_id, question) values (p_business, v_owner, auth.uid(), trim(p_question)) returning id into v;
  return jsonb_build_object('id', v, 'used', v_used + 1, 'quota', v_quota);
end $$;
create function public.ai_usage(p_business uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_owner uuid;
begin
  perform private.require(p_business, 'ai.use');
  select owner_id into v_owner from public.businesses where id = p_business;
  return jsonb_build_object('quota', (private.effective_plan(v_owner)).ai_monthly_quota, 'used', (select count(*) from public.ai_usage_logs
    where owner_id = v_owner and status <> 'failed' and created_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'));
end $$;

-- ---------------------------------------------------------------- rate limiting (service role)
create function public.rate_limit(p_key text, p_max int, p_seconds int) returns boolean language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  insert into private.rate_limits as r (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update set hits = case when r.window_start < now() - make_interval(secs => p_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_seconds) then now() else r.window_start end
  returning hits into v;
  return v <= p_max;
end $$;

-- ---------------------------------------------------------------- support
create function public.create_ticket(p_business uuid, p_subject text, p_category text, p_body text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid; u uuid := private.active_user();
begin
  if p_business is not null and (private.membership(p_business)).id is null then p_business := null; end if;
  if (select count(*) from public.support_tickets where user_id = u and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'You have opened several tickets already. Please wait a little.' using errcode='P0001'; end if;
  insert into public.support_tickets (user_id, business_id, subject, category, is_priority) values (u, p_business, trim(p_subject), p_category,
    coalesce(((private.effective_plan(u)).features->>'priority_support')::boolean,false)) returning id into v;
  insert into public.support_ticket_messages (ticket_id, author_id, body) values (v, u, trim(p_body));
  return v;
end $$;
create function public.reply_ticket(p_ticket uuid, p_body text) returns void language plpgsql security definer set search_path = '' as $$
declare t public.support_tickets; u uuid := private.active_user(); v_staff boolean;
begin
  select * into t from public.support_tickets where id = p_ticket for update;
  if not found or (t.user_id <> u and not private.is_platform_admin()) then raise exception 'Record not found.' using errcode='P0001'; end if;
  v_staff := t.user_id <> u;
  insert into public.support_ticket_messages (ticket_id, author_id, from_staff, body) values (p_ticket, u, v_staff, trim(p_body));
  update public.support_tickets set status = case when v_staff then 'in_progress' when status in ('resolved','closed') then 'open' else status end where id = p_ticket;
  if v_staff then perform private.notify(t.user_id, null, 'support', 'Support replied: ' || t.subject, left(trim(p_body),140), '/support?ticket=' || p_ticket, 'ticket:' || gen_random_uuid()); end if;
end $$;

-- The audit trail in a readable form.
create function public.list_activity(p_business uuid, p_limit int, p_offset int)
returns table (id uuid, created_at timestamptz, actor text, action text, entity text, subject text, amount text, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require(p_business, 'activity.read');
  return query select a.id, a.created_at, coalesce(private.display_name(a.actor_id),'System'), a.action, a.entity,
    coalesce(r.d->>'name', r.d->>'description', r.d->>'number', r.d->>'email', private.display_name((r.d->>'user_id')::uuid)),
    coalesce(r.d->>'amount', r.d->>'total_amount'), count(*) over ()
  from public.activity_logs a cross join lateral (select coalesce(a.new_data, a.old_data) d) r
  where a.business_id = p_business order by a.created_at desc, a.id limit least(p_limit,100) offset p_offset;
end $$;

-- ---------------------------------------------------------------- platform administration
create function private.require_platform_admin() returns void language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.active_user();
  if not private.is_platform_admin() then raise exception 'You do not have permission to do this.' using errcode='P0001'; end if;
end $$;

create function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return jsonb_build_object(
    'users', (select count(*) from public.profiles), 'suspended', (select count(*) from public.profiles where suspended_at is not null),
    'businesses', (select count(*) from public.businesses where deleted_at is null and not is_demo),
    'active_subscriptions', (select count(distinct user_id) from public.subscriptions where status = 'active' and now() between period_start and period_end),
    'expired_subscriptions', (select count(*) from (select user_id from public.subscriptions group by 1 having max(period_end) <= now()) q),
    'revenue_total', (select coalesce(sum(amount),0) from public.invoices where status = 'paid'),
    'revenue_month', (select coalesce(sum(amount),0) from public.invoices where status = 'paid' and paid_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'),
    'open_tickets', (select count(*) from public.support_tickets where status in ('open','in_progress')),
    'revenue_series', (select jsonb_agg(jsonb_build_object('month', m::date, 'amount', (select coalesce(sum(amount),0) from public.invoices where status='paid'
        and date_trunc('month', paid_at at time zone 'Asia/Jakarta') = m)) order by m)
      from generate_series(date_trunc('month', now() at time zone 'Asia/Jakarta') - interval '11 months', date_trunc('month', now() at time zone 'Asia/Jakarta'), interval '1 month') m),
    'by_plan', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'count', c)),'[]') from (select p.name, p.sort_order, count(distinct s.user_id) c from public.subscriptions s
      join public.subscription_plans p on p.id = s.plan_id where s.status='active' and now() between s.period_start and s.period_end group by 1,2 order by 2) q));
end $$;

create function public.admin_users(p_search text, p_limit int, p_offset int)
returns table (id uuid, name text, email text, plan text, businesses bigint, created_at timestamptz, suspended_at timestamptz, suspended_reason text, last_sign_in_at timestamptz, is_admin boolean, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query select p.id, p.full_name, p.email, (private.effective_plan(p.id)).name, (select count(*) from public.businesses b where b.owner_id = p.id and b.deleted_at is null and not b.is_demo),
    p.created_at, p.suspended_at, p.suspended_reason, u.last_sign_in_at, exists (select 1 from public.platform_admins a where a.user_id = p.id), count(*) over ()
  from public.profiles p join auth.users u on u.id = p.id
  where coalesce(p_search,'') = '' or position(lower(p_search) in lower(p.email)) > 0 or position(lower(p_search) in lower(p.full_name)) > 0
  order by p.created_at desc limit least(p_limit,100) offset p_offset;
end $$;

create function public.admin_businesses(p_search text, p_limit int, p_offset int)
returns table (id uuid, name text, category text, owner_email text, plan text, members bigint, transactions bigint, created_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query select b.id, b.name, b.category, p.email, (private.effective_plan(p.id)).name, (select count(*) from public.business_members m where m.business_id = b.id),
    (select count(*) from public.transactions t where t.business_id = b.id and t.deleted_at is null), b.created_at, count(*) over ()
  from public.businesses b join public.profiles p on p.id = b.owner_id where b.deleted_at is null and not b.is_demo
    and (coalesce(p_search,'') = '' or position(lower(p_search) in lower(b.name)) > 0 or position(lower(p_search) in lower(p.email)) > 0)
  order by b.created_at desc limit least(p_limit,100) offset p_offset;
end $$;

create function public.admin_set_suspended(p_user uuid, p_suspend boolean, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if exists (select 1 from public.platform_admins where user_id = p_user) then raise exception 'Platform administrators cannot be suspended here.' using errcode='P0001'; end if;
  update public.profiles set suspended_at = case when p_suspend then now() end, suspended_reason = case when p_suspend then left(p_reason,300) end where id = p_user;
  insert into public.activity_logs (actor_id, action, entity, entity_id, new_data) values (auth.uid(), case when p_suspend then 'suspend' else 'unsuspend' end, 'profiles', p_user, jsonb_build_object('reason', p_reason));
end $$;

create function public.admin_update_plan(p_id uuid, p jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare o public.subscription_plans;
begin
  perform private.require_platform_admin();
  select * into o from public.subscription_plans where id = p_id for update;
  if not found then raise exception 'Record not found.' using errcode='P0001'; end if;
  if o.code = 'free' and (p->>'price')::numeric <> 0 then raise exception 'The Free plan must stay free.' using errcode='P0001'; end if;
  if o.code <> 'free' and (p->>'price')::numeric < 1000 then raise exception 'Paid plans must cost at least Rp1.000.' using errcode='P0001'; end if;
  update public.subscription_plans set name = p->>'name', description = p->>'description', price = (p->>'price')::numeric,
    max_businesses = nullif(p->>'max_businesses','')::int, max_transactions_per_month = nullif(p->>'max_transactions_per_month','')::int,
    ai_monthly_quota = coalesce(nullif(p->>'ai_monthly_quota','')::int,0), is_active = (o.code = 'free' or coalesce((p->>'is_active')::boolean,true)) where id = p_id;
  insert into public.activity_logs (actor_id, action, entity, entity_id, old_data, new_data) values (auth.uid(), 'update', 'subscription_plans', p_id, to_jsonb(o), p);
end $$;

create function public.admin_payments(p_status text, p_limit int, p_offset int)
returns table (id uuid, order_id text, email text, plan text, kind text, amount numeric, status public.invoice_status, payment_type text, created_at timestamptz, paid_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query select i.id, i.order_id, p.email, s.name, i.kind, i.amount, i.status, i.payment_type, i.created_at, i.paid_at, count(*) over ()
  from public.invoices i join public.profiles p on p.id = i.user_id join public.subscription_plans s on s.id = i.plan_id
  where coalesce(p_status,'') = '' or i.status::text = p_status order by i.created_at desc limit least(p_limit,100) offset p_offset;
end $$;

create function public.admin_subscriptions(p_state text, p_limit int, p_offset int)
returns table (id uuid, email text, plan text, period_start timestamptz, period_end timestamptz, state text, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query select q.*, count(*) over () from (
    select s.id, p.email, l.name, s.period_start, s.period_end, case when s.status <> 'active' then s.status when s.period_end <= now() then 'expired'
      when s.period_start > now() then 'upcoming' when s.cancel_at_period_end then 'cancelling' else 'active' end as state
    from public.subscriptions s join public.profiles p on p.id = s.user_id join public.subscription_plans l on l.id = s.plan_id) q
  where coalesce(p_state,'') = '' or q.state = p_state or (p_state = 'active' and q.state = 'cancelling') order by q.period_end desc limit least(p_limit,100) offset p_offset;
end $$;

-- What happened and when, without the tenants' financial contents.
create function public.admin_activity(p_limit int, p_offset int) returns table (id uuid, created_at timestamptz, actor text, action text, entity text, business text, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query select a.id, a.created_at, p.email, a.action, a.entity, b.name, count(*) over () from public.activity_logs a
  left join public.profiles p on p.id = a.actor_id left join public.businesses b on b.id = a.business_id order by a.created_at desc limit least(p_limit,100) offset p_offset;
end $$;

create function public.admin_tickets(p_status text, p_limit int, p_offset int)
returns table (id uuid, subject text, category text, status public.ticket_status, is_priority boolean, email text, created_at timestamptz, updated_at timestamptz, total_count bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query select t.id, t.subject, t.category, t.status, t.is_priority, p.email, t.created_at, t.updated_at, count(*) over () from public.support_tickets t join public.profiles p on p.id = t.user_id
  where coalesce(p_status,'') = '' or t.status::text = p_status order by (t.status in ('open','in_progress')) desc, t.is_priority desc, t.updated_at desc limit least(p_limit,100) offset p_offset;
end $$;

create function public.admin_health() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return jsonb_build_object('db_size', pg_size_pretty(pg_database_size(current_database())), 'errors_24h', (select count(*) from public.error_logs where created_at > now() - interval '24 hours'),
    'recent_errors', (select coalesce(jsonb_agg(to_jsonb(e) - 'detail'),'[]') from (select * from public.error_logs order by created_at desc limit 20) e),
    'last_payment_event', (select max(created_at) from public.payment_events),
    -- Cached balances must equal the ledger. Anything above zero needs attention.
    'balance_mismatches', (select count(*) from public.financial_accounts a where a.current_balance <>
      (select coalesce(sum(case direction when 'debit' then amount else -amount end),0) from public.ledger_entries l where l.account_id = a.id)));
end $$;
