-- Shared helpers and users. Each file that includes this runs in one transaction and rolls back.
\set ON_ERROR_STOP on
\set QUIET on
begin;
create schema t;
grant usage, create on schema t to authenticated, anon;
create table t.ids (k text primary key, v uuid); grant all on t.ids to authenticated;
create function t.id(p text) returns uuid language sql as $$ select v from t.ids where k = p $$;
create function t.put(p text, x uuid) returns void language sql as $$ insert into t.ids values (p,x) on conflict (k) do update set v = excluded.v $$;
create function t.ok(c boolean, msg text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAILED: %', msg; end if; raise notice 'ok  %', msg; end $$;
create function t.fails(q text, pattern text, msg text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm ~* pattern then raise notice 'ok  %', msg; return; end if;
    raise exception 'FAILED: % (unexpected error: %)', msg, sqlerrm; end;
  raise exception 'FAILED: % (no error raised)', msg;
end $$;
create function t.login(p text) returns void language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', t.id(p), 'role','authenticated')::text, true) $$;
create function t.bal(p text) returns numeric language sql security definer as $$ select current_balance from public.financial_accounts where id = t.id(p) $$;
-- The full version, granted by the same function the webhook uses.
update public.subscription_plans set is_active = true where code = 'full';
create function t.buy(p_user text) returns text language plpgsql security definer as $$
declare i public.invoices; begin perform t.login(p_user); i := public.create_purchase_invoice();
  return public.apply_invoice_payment(i.order_id,'paid',i.amount,i.order_id||'-e',null,'qris','{}'); end $$;

do $$ declare n text; begin
  foreach n in array array['alice','bob','carl','dina','evi','frank'] loop
    perform t.put(n, gen_random_uuid());
    insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data) values (t.id(n),'00000000-0000-0000-0000-000000000000','authenticated','authenticated', n||'@test.local', now(), json_build_object('full_name', initcap(n)));
  end loop;
end $$;
grant execute on all functions in schema t to authenticated;
create function t.today() returns date language sql as $$ select (now() at time zone 'Asia/Jakarta')::date $$;
grant execute on function t.today() to authenticated;
