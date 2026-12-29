-- Authorization helpers, triggers and Row Level Security.

create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

create function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(coalesce(new.email,'')), left(coalesce(new.raw_user_meta_data->>'full_name',''),120))
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();
create trigger on_auth_user_email after update of email on auth.users for each row
  when (old.email is distinct from new.email) execute function private.handle_new_user();

create function private.is_platform_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()))
$$;

create function private.today(p_tz text) returns date language sql stable set search_path = '' as $$
  select (now() at time zone p_tz)::date
$$;
create function private.business_today(p_business uuid) returns date language sql stable security definer set search_path = '' as $$
  select private.today(timezone) from public.businesses where id = p_business
$$;

-- The plan a user is entitled to right now. Expired periods fall back to Free.
create function private.effective_plan(p_user uuid) returns public.subscription_plans
language sql stable security definer set search_path = '' as $$
  select x from (
    select p as x, p.price from public.subscriptions s join public.subscription_plans p on p.id = s.plan_id
    where s.user_id = p_user and s.status = 'active' and now() >= s.period_start and now() < s.period_end
    union all
    select p, -1 from public.subscription_plans p where p.code = 'free'
  ) q order by price desc limit 1
$$;

create function private.has_feature(p_business uuid, p_feature text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(((private.effective_plan(b.owner_id)).features ->> p_feature)::boolean, false)
  from public.businesses b where b.id = p_business
$$;

create function private.role_allows(r public.member_role, act text) returns boolean
language sql immutable set search_path = '' as $$
  select case r
    when 'owner' then true
    when 'admin' then act = any (array['income.create','tx.read','tx.write','accounts.read','accounts.write',
      'categories.write','contacts.read','contacts.write','receivables.read','receivables.write',
      'payables.read','payables.write','assets.read','assets.write','reports.read','ai.use','activity.read'])
    when 'accountant' then act = any (array['income.create','tx.read','tx.write','accounts.read','contacts.read',
      'receivables.read','receivables.write','payables.read','payables.write','assets.read','assets.write',
      'reports.read','export','ai.use'])
    when 'cashier' then act = any (array['income.create','tx.read_own'])
    when 'viewer' then act = any (array['tx.read','accounts.read','contacts.read','receivables.read',
      'payables.read','assets.read','reports.read'])
  end
$$;

-- When a plan lapses, the oldest businesses within the limit stay writable and the rest become read-only.
create function private.within_business_limit(p_business uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select b.is_demo or coalesce((private.effective_plan(b.owner_id)).max_businesses, 2147483647) >
    (select count(*) from public.businesses o where o.owner_id = b.owner_id and o.deleted_at is null
       and not o.is_demo and (o.created_at, o.id) < (b.created_at, b.id))
  from public.businesses b where b.id = p_business
$$;

-- Returns null when allowed, otherwise why not: 'role' or 'plan'.
create function private.denial(m public.business_members, act text) returns text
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

create function private.membership(p_business uuid) returns public.business_members
language sql stable security definer set search_path = '' as $$
  select m from public.business_members m where m.business_id = p_business and m.user_id = (select auth.uid())
$$;

create function private.can(p_business uuid, act text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.denial(private.membership(p_business), act) is null
$$;

-- For RLS: evaluated once per statement instead of once per row.
create function private.allowed(act text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.business_id from public.business_members m
  where m.user_id = (select auth.uid()) and private.denial(m, act) is null
$$;
create function private.my_businesses() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.business_id from public.business_members m
  join public.businesses b on b.id = m.business_id and b.deleted_at is null
  join public.profiles p on p.id = m.user_id and p.suspended_at is null
  where m.user_id = (select auth.uid())
$$;
-- Branch limits for the current user: rows only for members tied to a branch.
create function private.branch_ok(p_business uuid, p_branch uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.business_members m where m.business_id = p_business
    and m.user_id = (select auth.uid()) and m.branch_id is not null and m.branch_id is distinct from p_branch)
$$;

create function private.require(p_business uuid, act text) returns void
language plpgsql stable security definer set search_path = '' as $$
declare d text := private.denial(private.membership(p_business), act);
begin
  if d = 'plan' then raise exception 'Your current plan does not include this. Upgrade to continue.' using errcode = 'P0001', hint = 'plan'; end if;
  if d is not null then raise exception 'You do not have permission to do this.' using errcode = 'P0001', hint = 'role'; end if;
end $$;

create function private.display_name(p_user uuid) returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(full_name,''), email) from public.profiles where id = p_user
$$;

-- Audit trail.
create function private.audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb; n jsonb; r jsonb; act text;
begin
  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  if tg_op = 'UPDATE' and (o - 'updated_at' - 'current_balance') = (n - 'updated_at' - 'current_balance') then return null; end if;
  r := coalesce(n, o);
  act := case when tg_op = 'UPDATE' and n->>'deleted_at' is not null and o->>'deleted_at' is null then 'delete' else lower(tg_op) end;
  insert into public.activity_logs (business_id, actor_id, action, entity, entity_id, old_data, new_data)
  values (case when tg_table_name = 'businesses' then (r->>'id')::uuid else (r->>'business_id')::uuid end,
          (select auth.uid()), act, tg_table_name, (r->>'id')::uuid, o, n);
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['businesses','business_members','invitations','categories','customers','suppliers','branches',
    'financial_accounts','transactions','receivables','payables','receivable_payments','payable_payments','assets'] loop
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit()', t);
  end loop;
  foreach t in array array['profiles','businesses','business_members','invitations','categories','customers','suppliers','branches',
    'financial_accounts','transactions','receivables','payables','assets','subscriptions','subscription_plans','invoices','support_tickets'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch()', t);
  end loop;
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Start from nothing, then grant exactly what the client may do.
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;
revoke execute on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on function private.allowed(text), private.my_businesses(), private.branch_ok(uuid,uuid),
  private.is_platform_admin(), private.today(text), private.display_name(uuid) to authenticated;
grant all on all tables in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;

grant select on public.subscription_plans to anon, authenticated;
grant select on public.profiles, public.subscriptions, public.invoices, public.businesses, public.branches, public.business_members,
  public.invitations, public.categories, public.customers, public.suppliers, public.financial_accounts, public.transactions,
  public.transfers, public.ledger_entries, public.transaction_attachments, public.receivables, public.receivable_payments,
  public.payables, public.payable_payments, public.assets, public.asset_history, public.notifications, public.activity_logs,
  public.ai_usage_logs, public.support_tickets, public.support_ticket_messages, public.platform_admins to authenticated;

grant update (full_name, phone) on public.profiles to authenticated;
grant update (name, category, business_type, address, phone, email, tax_id, currency, timezone, accounting_basis,
  monthly_profit_target, onboarding_completed) on public.businesses to authenticated;
grant insert (business_id, name, address), update (name, address, is_active) on public.branches to authenticated;
grant insert (business_id, kind, name, statement_group), update (name, statement_group, is_active) on public.categories to authenticated;
grant insert (business_id, name, phone, email, address, notes), update (name, phone, email, address, notes, deleted_at) on public.customers to authenticated;
grant insert (business_id, name, phone, email, address, notes), update (name, phone, email, address, notes, deleted_at) on public.suppliers to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant update (status) on public.support_tickets to authenticated;

create policy plans_read on public.subscription_plans for select to anon, authenticated using (true);
create policy profiles_self on public.profiles for select to authenticated using (id = (select auth.uid()) or (select private.is_platform_admin()));
create policy profiles_update on public.profiles for update to authenticated using (id = (select auth.uid()) and suspended_at is null) with check (id = (select auth.uid()));
create policy admins_self on public.platform_admins for select to authenticated using (user_id = (select auth.uid()));
create policy subscriptions_read on public.subscriptions for select to authenticated using (user_id = (select auth.uid()) or (select private.is_platform_admin()));
create policy invoices_read on public.invoices for select to authenticated using (user_id = (select auth.uid()) or (select private.is_platform_admin()));

create policy businesses_read on public.businesses for select to authenticated using (id in (select private.my_businesses()));
create policy businesses_update on public.businesses for update to authenticated
  using (id in (select private.allowed('settings.manage'))) with check (id in (select private.allowed('settings.manage')));

create policy members_read on public.business_members for select to authenticated
  using (user_id = (select auth.uid()) or business_id in (select private.allowed('members.read')));
create policy invitations_read on public.invitations for select to authenticated using (business_id in (select private.allowed('members.read')));

create policy branches_read on public.branches for select to authenticated using (business_id in (select private.my_businesses()));
create policy branches_insert on public.branches for insert to authenticated with check (business_id in (select private.allowed('branches.write')));
create policy branches_update on public.branches for update to authenticated
  using (business_id in (select private.allowed('branches.write'))) with check (business_id in (select private.allowed('branches.write')));

create policy categories_read on public.categories for select to authenticated using (business_id in (select private.my_businesses()));
create policy categories_insert on public.categories for insert to authenticated with check (business_id in (select private.allowed('categories.write')));
create policy categories_update on public.categories for update to authenticated
  using (business_id in (select private.allowed('categories.write'))) with check (business_id in (select private.allowed('categories.write')));

create policy customers_read on public.customers for select to authenticated using (business_id in (select private.allowed('contacts.read')));
create policy customers_insert on public.customers for insert to authenticated with check (business_id in (select private.allowed('contacts.write')));
create policy customers_update on public.customers for update to authenticated
  using (business_id in (select private.allowed('contacts.write'))) with check (business_id in (select private.allowed('contacts.write')));
create policy suppliers_read on public.suppliers for select to authenticated using (business_id in (select private.allowed('contacts.read')));
create policy suppliers_insert on public.suppliers for insert to authenticated with check (business_id in (select private.allowed('contacts.write')));
create policy suppliers_update on public.suppliers for update to authenticated
  using (business_id in (select private.allowed('contacts.write'))) with check (business_id in (select private.allowed('contacts.write')));

create policy accounts_read on public.financial_accounts for select to authenticated using (business_id in (select private.allowed('accounts.read')));
create policy ledger_read on public.ledger_entries for select to authenticated using (business_id in (select private.allowed('accounts.read')));

-- Cashiers see only what they recorded; branch staff only their branch.
create policy transactions_read on public.transactions for select to authenticated using (
  deleted_at is null and (
    (business_id in (select private.allowed('tx.read')) and private.branch_ok(business_id, branch_id))
    or (created_by = (select auth.uid()) and business_id in (select private.allowed('tx.read_own')))));
create policy transfers_read on public.transfers for select to authenticated using (
  exists (select 1 from public.transactions t where t.id = transaction_id));
create policy attachments_read on public.transaction_attachments for select to authenticated using (
  exists (select 1 from public.transactions t where t.id = transaction_id));

create policy receivables_read on public.receivables for select to authenticated
  using (deleted_at is null and business_id in (select private.allowed('receivables.read')));
create policy receivable_payments_read on public.receivable_payments for select to authenticated
  using (business_id in (select private.allowed('receivables.read')));
create policy payables_read on public.payables for select to authenticated
  using (deleted_at is null and business_id in (select private.allowed('payables.read')));
create policy payable_payments_read on public.payable_payments for select to authenticated
  using (business_id in (select private.allowed('payables.read')));
create policy assets_read on public.assets for select to authenticated
  using (deleted_at is null and business_id in (select private.allowed('assets.read')));
create policy asset_history_read on public.asset_history for select to authenticated
  using (business_id in (select private.allowed('assets.read')));

create policy notifications_read on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy activity_read on public.activity_logs for select to authenticated
  using (business_id in (select private.allowed('activity.read')));
create policy ai_read on public.ai_usage_logs for select to authenticated
  using (user_id = (select auth.uid()) and business_id in (select private.my_businesses()));

create policy tickets_read on public.support_tickets for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_platform_admin()));
create policy tickets_update on public.support_tickets for update to authenticated
  using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy ticket_messages_read on public.support_ticket_messages for select to authenticated
  using (exists (select 1 from public.support_tickets t where t.id = ticket_id));
