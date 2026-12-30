-- Regressions found in the pre-launch audit: archived accounts, paid features through the API, restricted staff, and billing credit.
\ir prelude.sql
create function t.mk(p_user text, p_name text) returns uuid language plpgsql as $$ begin
  perform t.login(p_user);
  return public.create_business(jsonb_build_object('name',p_name,'category','Retail','business_type','PT')); end $$;
create function t.acc(p_name text, p_open numeric) returns uuid language sql as $$
  select public.save_account(t.id('biz'), null, jsonb_build_object('name',p_name,'type','bank','opening_balance',p_open,'opening_date',t.today()-60)) $$;
create function t.tx(typ text, amt numeric, acc text, cat text, extra jsonb default '{}') returns uuid language sql as $$
  select public.save_transaction(t.id('biz'), null, jsonb_build_object('type',typ,'amount',amt,'transaction_date',t.today(),'account_id',t.id(acc),'category_id',t.id(cat),'description','audit '||typ) || extra, gen_random_uuid()) $$;
create function t.join(p_user text, p_role public.member_role, p_modules text[] default null) returns void language plpgsql as $$ declare i uuid; begin
  perform t.login('alice'); i := public.invite_member(t.id('biz'), p_user||'@test.local', p_role, p_modules);
  perform t.login(p_user); perform public.accept_invitation(i); perform t.login('alice'); end $$;
grant execute on all functions in schema t to authenticated;

set local role authenticated;
select t.put('biz', t.mk('alice','Toko Audit'));
select t.put('sales', id) from categories where business_id = t.id('biz') and name = 'Product Sales';
select t.put('rent', id) from categories where business_id = t.id('biz') and name = 'Rent';
select t.put('main', t.acc('Main', 1000000)); select t.put('old', t.acc('Old bank', 0));

-- ------------------------------------------------ archived accounts keep a zero balance
select t.put('in', t.tx('income', 50000, 'old', 'sales'));
select t.put('out', t.tx('transfer', 50000, 'old', 'sales', jsonb_build_object('to_account_id', t.id('main'))));
select public.archive_account(t.id('old'), true);
select t.fails($q$ select public.delete_transaction(t.id('in')) $q$, 'archived', 'a transaction on an archived account cannot be deleted');
select t.fails($q$ select public.delete_transaction(t.id('out')) $q$, 'archived', 'a transfer from an archived account cannot be deleted');
select t.fails($q$ select public.save_transaction(t.id('biz'), t.id('in'), jsonb_build_object('type','income','amount',50000,'transaction_date',t.today(),'account_id',t.id('main'),'category_id',t.id('sales'),'description','moved')) $q$, 'archived', 'a transaction cannot be moved off an archived account');
select t.ok(t.bal('old') = 0 and t.bal('main') = 1050000, 'an archived account stays at zero');
select public.archive_account(t.id('old'), false); select public.delete_transaction(t.id('out')); select public.delete_transaction(t.id('in'));
select t.ok(t.bal('old') = 0 and t.bal('main') = 1000000, 'after restoring the account the entries can be deleted');

-- ------------------------------------------------ currency
select t.fails($q$ update businesses set currency = 'USD' where id = t.id('biz') $q$, 'currency', 'the currency is locked once records exist');
update businesses set name = 'Toko Audit', currency = 'IDR' where id = t.id('biz');

-- ------------------------------------------------ paid reports are refused by the database, not only by the pages
select t.fails($q$ select public.report_cash_flow(t.id('biz'), t.today(), t.today()) $q$, 'plan', 'Free cannot read the cash flow statement through the API');
select t.fails($q$ select * from public.report_cash_series(t.id('biz'), t.today(), t.today(), 'day') $q$, 'plan', 'Free cannot read the cash series through the API');
select t.fails($q$ select * from public.report_outstanding(t.id('biz'), 'receivable', t.today(), t.today()) $q$, 'plan', 'Free cannot read the debt report through the API');
select t.ok((public.report_summary(t.id('biz'),'cash',t.today(),t.today())->>'cash_balance')::numeric = 1000000, 'Free keeps the basic dashboard');

-- ------------------------------------------------ automatic numbers skip ones typed by hand
reset role; select t.buy('alice','enterprise'); set local role authenticated; select t.login('alice');
create function t.debt(fn text, num text) returns uuid language plpgsql as $$ declare v uuid; begin
  execute format('select public.save_%s($1,null,$2,$3)', fn) into v using t.id('biz'), jsonb_build_object('contact_name','PT Mitra','total_amount',1000,'issue_date',t.today(),'due_date',t.today(),'number',num,
    'category_id',t.id(case fn when 'receivable' then 'sales' else 'rent' end)), gen_random_uuid(); return v; end $$;
select t.debt('receivable', 'AR-'||to_char(t.today(),'YYYYMM')||'-0001'), t.debt('payable', 'AP-'||to_char(t.today(),'YYYYMM')||'-0001');
select t.ok(t.debt('receivable', null) is not null and t.debt('payable', null) is not null, 'an automatic number never collides with a typed one');

-- ------------------------------------------------ restricted staff
insert into branches (business_id, name) values (t.id('biz'),'Bandung'),(t.id('biz'),'Surabaya');
select t.put('bdg', id) from branches where name = 'Bandung'; select t.put('sby', id) from branches where name = 'Surabaya';
select t.join('carl','admin'); select t.join('dina','admin', array['accounts']); select t.join('evi','admin');
select public.update_member((select id from public.list_members(t.id('biz')) where email = 'carl@test.local'),'admin',null,t.id('bdg'));
select t.tx('expense', 7000, 'main', 'rent', jsonb_build_object('branch_id', t.id('sby'))), t.tx('expense', 8000, 'main', 'rent', jsonb_build_object('branch_id', t.id('bdg')));
select t.login('carl');
select t.ok((select count(*) = 1 from notifications where type = 'transaction'), 'branch staff are notified about their own branch only');
select t.login('dina');
select t.ok((select count(*) = 0 from notifications where type = 'transaction'), 'staff without the transactions module get no transaction notifications');
select t.ok((select count(*) = 0 from activity_logs), 'staff limited to some modules cannot read the full activity log');
select t.login('evi');
select t.ok((select count(*) = 2 from notifications where type = 'transaction') and (select count(*) > 0 from activity_logs), 'an unrestricted admin keeps both');
select t.login('alice');
select public.remove_member((select id from public.list_members(t.id('biz')) where email = 'evi@test.local'));
select t.login('evi');
select t.ok((select count(*) = 0 from notifications where business_id = t.id('biz')), 'removed staff lose the business''s notifications');

-- ------------------------------------------------ billing
reset role;
select t.buy('bob','pro'), t.buy('bob','pro') from generate_series(1,1);
select t.buy('bob','pro'); select t.buy('bob','pro');
select t.ok((select count(*) = 4 from subscriptions where user_id = t.id('bob')), 'four months of Pro are stacked');
select t.buy('bob','business');
select t.ok((select amount = 1000 from invoices where user_id = t.id('bob') and kind = 'upgrade'), 'a large credit leaves the minimum payment');
-- 4 x 49.000 = 196.000 credit, 98.000 used on the invoice, 98.000 left = 98/99 of another month.
select t.ok((select period_end between now() + interval '56 days' and now() + interval '62 days' and price_paid = 197000 from subscriptions where user_id = t.id('bob') and status = 'active'), 'credit above the price becomes extra days instead of being lost');

create function t.inv(p_user text, p_plan text) returns text language plpgsql as $$ begin perform t.login(p_user); return (public.create_subscription_invoice(p_plan)).order_id; end $$;
create function t.pay(o text, st text, k text, raw text default 'settlement') returns text language sql as $$
  select public.apply_invoice_payment(o, st, (select amount from public.invoices where order_id = o), o||k, null, 'credit_card', jsonb_build_object('transaction_status', raw)) $$;
create temp table o (k text, v text); create temp table r (x text, n int generated always as identity);
select t.buy('frank','pro');
insert into o select 'a', t.inv('frank','business');
update invoices set expires_at = now() + interval '30 minutes' where order_id = (select v from o where k = 'a');
insert into o select 'b', t.inv('frank','business');
select t.pay((select v from o where k='a'),'paid','1'), t.pay((select v from o where k='b'),'paid','1');
select t.ok((select max(period_end) < now() + interval '50 days' and sum(price_paid) = 149000 from subscriptions where user_id = t.id('frank') and status = 'active'), 'the same unused time is not credited twice');

insert into o select 'c', t.inv('evi','business');
select t.pay((select v from o where k='c'),'paid','1','capture');
insert into r (x) select t.pay((select v from o where k='c'),'failed','2','cancel');
select t.ok((select x = 'refunded' from r order by n desc limit 1) and (private.effective_plan(t.id('evi'))).code = 'free', 'a card payment cancelled after capture ends the plan');
insert into o select 'd', t.inv('evi','business');
insert into r (x) select t.pay((select v from o where k='d'),'failed','1','deny');
select t.ok((select x = 'failed' from r order by n desc limit 1) and (private.effective_plan(t.id('evi'))).code = 'free', 'a denied payment opens nothing');
insert into r (x) select t.pay((select v from o where k='d'),'pending','2','pending');
select t.ok((select x = 'noted' from r order by n desc limit 1) and (private.effective_plan(t.id('evi'))).code = 'free', 'a pending payment opens nothing');
select t.ok(t.pay((select v from o where k='d'),'paid','3') = 'activated', 'a retry on the same invoice that succeeds opens the plan');

select t.ok((select count(*) = 0 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','private') and has_function_privilege('anon', p.oid, 'execute')), 'signed-out visitors can call no function at all');
select t.ok((select count(*) = 0 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname not in ('allowed','my_businesses','branch_ok','is_platform_admin','today','display_name') and has_function_privilege('authenticated', p.oid, 'execute')), 'internal functions are not callable by users');
select t.ok((select count(*) = 0 from financial_accounts a where archived_at is not null and current_balance <> 0), 'no archived account holds money');
rollback;
