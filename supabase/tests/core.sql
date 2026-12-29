-- Runs inside one transaction and rolls back. Any failed check aborts with its message.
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
-- A paid plan granted by the same function the webhook uses.
create function t.buy(p_user text, p_plan text) returns text language plpgsql security definer as $$
declare i public.invoices; begin perform t.login(p_user); i := public.create_subscription_invoice(p_plan);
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

set local role authenticated;
-- ------------------------------------------------ accounts, income, expense, transfer
select t.login('alice');
select t.put('biz', public.create_business('{"name":"Toko Alice","category":"Retail","business_type":"PT"}'));
select t.ok(public.create_business('{"name":"Toko Alice","category":"Retail","business_type":"PT"}') = t.id('biz'), 'double submit does not create two businesses');
select t.ok((select count(*) = 16 from categories where business_id = t.id('biz')), 'default categories are created');
select t.put('cash', public.save_account(t.id('biz'), null, json_build_object('name','Cash','type','cash','opening_balance',1000000,'opening_date',t.today()-60)::jsonb));
select t.put('bank', public.save_account(t.id('biz'), null, json_build_object('name','BCA','type','bank','opening_balance',5000000,'opening_date',t.today()-60)::jsonb));
select t.put('sales', id) from categories where business_id = t.id('biz') and name = 'Product Sales';
select t.put('rent', id) from categories where business_id = t.id('biz') and name = 'Rent';
select t.put('cogs', id) from categories where business_id = t.id('biz') and name = 'Inventory Purchases';
create function t.tx(typ text, amt numeric, d date, acc text, cat text, k uuid, extra jsonb default '{}') returns uuid language sql as $$
  select public.save_transaction(t.id('biz'), null, jsonb_build_object('type',typ,'amount',amt,'transaction_date',d,'account_id',t.id(acc),'category_id',t.id(cat),'description','test '||typ,'payment_method','cash') || extra, k) $$;

select t.put('k1', gen_random_uuid());
select t.put('inc1', t.tx('income', 2500000, t.today(), 'cash','sales', t.id('k1'), '{"party_name":"Budi"}'));
select t.ok(t.tx('income', 2500000, t.today(), 'cash','sales', t.id('k1')) = t.id('inc1'), 'repeated request returns the same transaction');
select t.ok(t.bal('cash') = 3500000, 'income raises the cash account once');
select t.put('exp1', t.tx('expense', 750000.50, t.today(), 'bank','rent', gen_random_uuid()));
select t.ok(t.bal('bank') = 4249999.50, 'expense lowers the bank account, with cents');
select t.put('trf1', t.tx('transfer', 1000000, t.today(), 'bank','rent', gen_random_uuid(), jsonb_build_object('to_account_id', t.id('cash'))));
select t.ok(t.bal('bank') = 3249999.50 and t.bal('cash') = 4500000, 'transfer moves money between accounts');
select t.ok((select count(*) = 2 and sum(case direction when 'debit' then amount else -amount end) = 0 from ledger_entries where transaction_id = t.id('trf1')), 'transfer has one debit and one equal credit');
select t.ok((s->>'income')::numeric = 2500000 and (s->>'expense')::numeric = 750000.50 and (s->>'cash_balance')::numeric = 7749999.50, 'transfer does not change income or expense')
  from public.report_summary(t.id('biz'),'cash',t.today(),t.today()) s;
select t.ok((select sum(inflow) = 2500000 and sum(outflow) = 750000.50 from public.report_cash_series(t.id('biz'), t.today(), t.today(), 'day')), 'transfer is not cash in or cash out');
select public.save_transaction(t.id('biz'), t.id('inc1'), jsonb_build_object('type','income','amount',3000000,'transaction_date',t.today(),'account_id',t.id('bank'),'category_id',t.id('sales'),'description','moved'));
select t.ok(t.bal('cash') = 2000000 and t.bal('bank') = 6249999.50, 'editing amount and account reposts the ledger');
select public.delete_transaction(t.id('exp1'));
select t.ok(t.bal('bank') = 7000000, 'deleting restores the balance');
select t.ok((select count(*) = 0 from transactions where id = t.id('exp1')), 'deleted transactions are hidden');
select t.ok((select count(*) = 1 from activity_logs where entity_id = t.id('exp1') and action = 'delete'), 'deletion is kept in the audit trail');
select t.fails($q$ select t.tx('income',0,t.today(),'cash','sales',null) $q$, 'greater than zero', 'zero amounts are refused');
select t.fails($q$ select t.tx('income',5,t.today()+2,'cash','sales',null) $q$, 'future', 'future dates are refused');
select t.fails($q$ select t.tx('income',5,t.today(),'cash','rent',null) $q$, 'category', 'income cannot use an expense category');
select t.fails($q$ select public.archive_account(t.id('cash'), true) $q$, 'remaining balance', 'an account with money cannot be archived');
select t.fails($q$ insert into ledger_entries (business_id,account_id,entry_date,direction,amount) values (t.id('biz'),t.id('cash'),t.today(),'debit',1) $q$, 'permission denied', 'the ledger cannot be written directly');
select t.fails($q$ update financial_accounts set current_balance = 9 $q$, 'permission denied', 'balances cannot be written directly');
select t.fails($q$ update businesses set owner_id = t.id('bob') $q$, 'permission denied', 'ownership cannot be changed directly');
select t.fails($q$ update profiles set suspended_at = null $q$, 'permission denied', 'users cannot lift a suspension');

-- ------------------------------------------------ plan limits
select t.fails($q$ select public.save_receivable(t.id('biz'), null, '{}') $q$, 'plan does not include', 'Free plan has no receivables');
select t.fails($q$ select public.create_business('{"name":"Second","category":"x","business_type":"y"}') $q$, 'plan includes 1', 'Free plan allows one business');
select t.fails($q$ select public.apply_invoice_payment('x','paid',1,'x','x','x','{}') $q$, 'permission denied', 'users cannot activate a plan themselves');
select t.fails($q$ insert into subscriptions (user_id,plan_id,period_start,period_end) select t.id('alice'), id, now(), now()+interval '1y' from subscription_plans limit 1 $q$, 'permission denied', 'users cannot insert a subscription');
do $$ begin for i in 1..48 loop perform t.tx('income', 1000, t.today(), 'cash','sales', null); end loop; end $$;
select t.ok((public.business_context(t.id('biz'))->'usage'->>'transactions')::int = 50, 'usage counts this month''s transactions');
select t.fails($q$ select t.tx('income',5,t.today(),'cash','sales',null) $q$, 'used all 50', 'the 51st transaction is refused on Free');

reset role;
select t.ok(t.buy('alice','business') = 'activated', 'a verified payment activates the plan');
select t.ok(public.apply_invoice_payment(order_id,'paid',amount,order_id||'-e',null,'qris','{}') = 'duplicate', 'a repeated webhook is ignored') from invoices where user_id = t.id('alice');
select t.ok(public.apply_invoice_payment(order_id,'paid',amount,order_id||'-f',null,'qris','{}') = 'already_paid', 'a second notice for a paid invoice changes nothing') from invoices where user_id = t.id('alice');
select t.ok((select count(*) = 1 from subscriptions where user_id = t.id('alice')), 'one payment gives one period');
set local role authenticated;
select t.login('alice');

-- ------------------------------------------------ receivables and payables
create function t.debt(fn text, amt numeric, issued date, due date, cat text, k uuid) returns uuid language plpgsql as $$ declare v uuid; begin
  execute format('select public.save_%s($1,null,$2,$3)', fn) into v using t.id('biz'), jsonb_build_object('contact_name','PT Mitra','total_amount',amt,'issue_date',issued,'due_date',due,'category_id',t.id(cat)), k; return v; end $$;
create temp table base as select public.report_summary(t.id('biz'),'cash',t.today()-30,t.today()) c, public.report_summary(t.id('biz'),'accrual',t.today()-30,t.today()) a, t.bal('bank') bank;
select t.put('ar', t.debt('receivable', 1000000, t.today()-10, t.today()-1, 'sales', gen_random_uuid()));
select t.ok((s->>'income')::numeric = (c->>'income')::numeric and (s->>'cash_balance') = (c->>'cash_balance') and (s->>'receivables')::numeric = 1000000, 'an unpaid receivable is not cash income') from base, public.report_summary(t.id('biz'),'cash',t.today()-30,t.today()) s;
select t.ok((s->>'income')::numeric = (a->>'income')::numeric + 1000000, 'accrual income counts it when issued') from base, public.report_summary(t.id('biz'),'accrual',t.today()-30,t.today()) s;
select t.ok((select status = 'overdue' and remaining = 1000000 from receivables_view where id = t.id('ar')), 'past due shows as overdue');
select t.put('pk', gen_random_uuid());
select t.put('pay', public.record_receivable_payment(t.id('ar'),400000,t.today(),t.id('bank'),'bank_transfer',null,t.id('pk')));
select t.ok(public.record_receivable_payment(t.id('ar'),400000,t.today(),t.id('bank'),'bank_transfer',null,t.id('pk')) = t.id('pay'), 'a repeated payment request returns the first payment');
select t.ok(t.bal('bank') = bank + 400000, 'the payment reaches the bank exactly once') from base;
select t.ok((select amount_paid = 400000 and remaining = 600000 from receivables_view where id = t.id('ar')), 'remaining balance is recalculated');
select t.ok((s->>'income')::numeric = (c->>'income')::numeric + 400000, 'cash income counts only what was paid') from base, public.report_summary(t.id('biz'),'cash',t.today()-30,t.today()) s;
select t.ok((s->>'income')::numeric = (a->>'income')::numeric + 1000000, 'accrual income is not counted twice') from base, public.report_summary(t.id('biz'),'accrual',t.today()-30,t.today()) s;
select t.fails($q$ select public.record_receivable_payment(t.id('ar'),600001,t.today(),t.id('bank'),'cash',null,gen_random_uuid()) $q$, 'larger than', 'overpayment is refused');
select t.fails($q$ select public.delete_transaction(transaction_id) from receivable_payments where id = t.id('pay') $q$, 'belongs to another record', 'a payment cannot be deleted from the transaction list');
select t.fails($q$ select public.delete_receivable(t.id('ar')) $q$, 'Void the recorded', 'a receivable with payments cannot be deleted');
select public.record_receivable_payment(t.id('ar'),600000,t.today(),t.id('cash'),'cash',null,gen_random_uuid());
select t.ok((select status = 'paid' from receivables_view where id = t.id('ar')), 'fully paid shows as paid');
select public.void_receivable_payment(t.id('pay')); select public.void_receivable_payment(t.id('pay'));
select t.ok(t.bal('bank') = bank and (select amount_paid = 600000 from receivables where id = t.id('ar')), 'voiding twice reverses once') from base;
select t.put('ap', t.debt('payable', 800000, t.today()-3, t.today()+2, 'cogs', gen_random_uuid()));
select t.put('app', public.record_payable_payment(t.id('ap'),300000,t.today(),t.id('bank'),'bank_transfer',null,gen_random_uuid()));
select t.ok(t.bal('bank') = bank - 300000 and (select remaining = 500000 and status = 'partially_paid' from payables_view where id = t.id('ap')), 'a bill payment lowers the bank and the debt') from base;
select t.ok((s->>'expense')::numeric = (a->>'expense')::numeric + 800000, 'accrual expense counts the whole bill') from base, public.report_summary(t.id('biz'),'accrual',t.today()-30,t.today()) s;
select t.ok((select remaining = 800000 from public.report_outstanding(t.id('biz'),'payable',t.today()-5,t.today()-1)), 'a past-dated report ignores later payments');

-- ------------------------------------------------ assets
create temp table base2 as select public.report_summary(t.id('biz'),'cash',t.today()-30,t.today()) c, t.bal('bank') bank;
select t.put('asset', public.save_asset(t.id('biz'),null,jsonb_build_object('name','Laptop','category','electronics','purchase_date',t.today(),'purchase_price',2000000,'current_value',2000000,'condition','new','account_id',t.id('bank')),gen_random_uuid()));
select t.ok(t.bal('bank') = bank - 2000000 and (s->>'expense') = (c->>'expense') and (s->>'asset_value')::numeric = 2000000, 'an asset purchase uses cash but is not an expense') from base2, public.report_summary(t.id('biz'),'cash',t.today()-30,t.today()) s;
select t.ok((f->>'closing')::numeric = (s->>'cash_balance')::numeric and (f->>'asset_purchases')::numeric = 2000000
  and (f->>'opening')::numeric + (f->>'new_account_balances')::numeric - (f->>'asset_purchases')::numeric
    + (select sum(case o->>'type' when 'income' then (o->>'amount')::numeric else -(o->>'amount')::numeric end) from jsonb_array_elements(f->'operating') o) = (f->>'closing')::numeric, 'the cash flow statement ties to account balances')
  from public.report_cash_flow(t.id('biz'),t.today()-90,t.today()) f, public.report_summary(t.id('biz'),'cash',t.today(),t.today()) s;
select t.ok((select running_balance from public.account_history(t.id('bank'),1,0)) = t.bal('bank'), 'the running balance ends at the account balance');

-- ------------------------------------------------ tenant isolation
select t.login('bob');
select t.ok((select count(*) from businesses)+(select count(*) from transactions)+(select count(*) from financial_accounts)+(select count(*) from receivables)+(select count(*) from categories)+(select count(*) from ledger_entries)+(select count(*) from activity_logs)+(select count(*) from customers)+(select count(*) from invoices)+(select count(*) from subscriptions)+(select count(*) from transactions_view)+(select count(*) from receivables_view) = 0, 'another user sees none of the data');
select t.ok((select count(*) = 1 from profiles), 'another user sees only their own profile');
select t.fails($q$ select t.tx('income',5,t.today(),'cash','sales',null) $q$, 'permission', 'another user cannot post');
select t.fails($q$ select public.report_summary(t.id('biz'),'cash',t.today(),t.today()) $q$, 'permission', 'another user cannot run reports');
select t.fails($q$ select public.delete_transaction(t.id('inc1')) $q$, 'permission', 'another user cannot delete');
select t.fails($q$ select * from public.account_history(t.id('bank')) $q$, 'permission', 'another user cannot read an account');
select t.fails($q$ select public.record_receivable_payment(t.id('ar'),1,t.today(),t.id('bank'),'cash',null,gen_random_uuid()) $q$, 'permission', 'another user cannot record a payment');
select t.ok(public.business_context(t.id('biz')) is null, 'another user gets no context');
select t.put('bobbiz', public.create_business('{"name":"Bob","category":"x","business_type":"y"}'));
select t.fails($q$ select public.save_transaction(t.id('bobbiz'),null,jsonb_build_object('type','income','amount',5,'transaction_date',t.today(),'account_id',t.id('cash'),'category_id',(select id from categories where business_id=t.id('bobbiz') and name='Commission'),'description','x')) $q$, 'cash account', 'one tenant cannot use another tenant''s account');
select t.fails($q$ select public.admin_overview() $q$, 'permission', 'normal users cannot open platform administration');

-- ------------------------------------------------ roles
select t.login('alice');
select t.put('i1', public.invite_member(t.id('biz'),'CARL@test.local','cashier'));
select t.put('i2', public.invite_member(t.id('biz'),'dina@test.local','accountant'));
select t.put('i3', public.invite_member(t.id('biz'),'evi@test.local','viewer', array['receivables']));
select t.put('i4', public.invite_member(t.id('biz'),'frank@test.local','admin'));
select t.login('bob'); select t.fails($q$ select public.accept_invitation(t.id('i1')) $q$, 'different email', 'an invitation cannot be used by someone else');
select t.login('carl'); select public.accept_invitation(t.id('i1'));
select t.login('dina'); select public.accept_invitation(t.id('i2'));
select t.login('evi'); select public.accept_invitation(t.id('i3'));
select t.login('frank'); select public.accept_invitation(t.id('i4'));
select t.login('carl');
select t.put('carltx', t.tx('income', 10000, t.today(), 'cash','sales', gen_random_uuid()));
select t.ok((select count(*) = 1 from transactions), 'a cashier records income and sees only their own entries');
select t.fails($q$ select t.tx('expense',5,t.today(),'cash','rent',null) $q$, 'permission', 'a cashier cannot record expenses');
select t.fails($q$ select public.delete_transaction(t.id('carltx')) $q$, 'permission', 'a cashier cannot delete');
select t.fails($q$ select public.report_summary(t.id('biz'),'cash',t.today(),t.today()) $q$, 'permission', 'a cashier cannot see reports');
select t.ok((select count(*) = 0 from financial_accounts) and (select count(*) = 2 from public.account_options(t.id('biz'))), 'a cashier can pick accounts but not see balances');
select t.login('evi');
select t.ok((select count(*) > 0 from receivables) and (select count(*) = 0 from transactions) and (select count(*) = 0 from payables), 'a viewer sees only permitted modules');
select t.fails($q$ select public.record_receivable_payment(t.id('ar'),1,t.today(),t.id('bank'),'cash',null,gen_random_uuid()) $q$, 'permission', 'a viewer cannot write');
select t.login('dina');
select t.ok(public.report_summary(t.id('biz'),'cash',t.today(),t.today()) is not null and public.business_context(t.id('biz'))->'permissions' ? 'export', 'an accountant reads and exports reports');
select t.fails($q$ insert into categories (business_id,kind,name,statement_group) values (t.id('biz'),'income','X','revenue') $q$, 'row-level security', 'an accountant cannot manage categories');
select t.fails($q$ select public.invite_member(t.id('biz'),'z@test.local','viewer') $q$, 'permission', 'an accountant cannot invite');
select t.login('frank');
insert into categories (business_id,kind,name,statement_group) values (t.id('biz'),'income','Workshops','revenue');
select t.ok((select count(*) = 1 from categories where name = 'Workshops'), 'an admin manages categories');
update businesses set name = 'Hacked'; select t.ok((select name = 'Toko Alice' from businesses where id = t.id('biz')), 'an admin cannot change business settings');
select t.fails($q$ select public.list_members(t.id('biz')) $q$, 'permission', 'an admin cannot manage employees');

-- ------------------------------------------------ billing lifecycle
reset role;
select t.ok(t.buy('alice','enterprise') = 'activated', 'an upgrade activates immediately');
select t.ok((select credit between 98000 and 99000 and amount = plan_price - credit from invoices where user_id = t.id('alice') and kind = 'upgrade'), 'an upgrade credits unused days');
select t.buy('alice','enterprise');
select t.ok((select count(*) = 2 and max(period_end) > now() + interval '55 days' from subscriptions where user_id = t.id('alice') and status = 'active'), 'a renewal extends from the current end date');
select t.ok(public.apply_invoice_payment((t.inv).order_id,'paid',1,'mm',null,'qris','{}') = 'amount_mismatch', 'a wrong amount is refused')
  from (select i as inv from (select public.create_subscription_invoice('enterprise') i) z) t;
set local role authenticated; select t.login('alice');
select t.put('br1', id) from (select 1) x, lateral (select gen_random_uuid() id) y;
insert into branches (business_id, name) values (t.id('biz'),'Bandung'),(t.id('biz'),'Surabaya');
select t.put('br1', id) from branches where name = 'Bandung';
select public.update_member((select id from public.list_members(t.id('biz')) where email = 'frank@test.local'),'admin',null,t.id('br1'));
select t.tx('income', 77000, t.today(),'cash','sales',gen_random_uuid(), jsonb_build_object('branch_id',t.id('br1')));
select t.ok((public.report_summary(t.id('biz'),'cash',t.today(),t.today(),t.id('br1'))->>'income')::numeric = 77000, 'reports filter by branch');
select t.ok((select count(*) = 1 from public.report_consolidated('cash',t.today(),t.today())), 'the owner gets a consolidated report');
select t.login('frank');
select t.ok((select count(*) = 1 from transactions), 'branch staff see only their branch');
select t.fails($q$ select public.delete_transaction(t.id('inc1')) $q$, 'not found', 'branch staff cannot touch other branches');
reset role;
update subscriptions set period_start = now() - interval '60 days', period_end = now() - interval '1 day' where user_id = t.id('alice');
set local role authenticated; select t.login('carl');
select t.ok((select count(*) = 0 from transactions), 'team access pauses when the plan expires');
select t.login('alice');
select t.ok((select count(*) > 0 from receivables), 'the owner can still read their data after expiry');
select t.fails($q$ select public.record_receivable_payment(t.id('ar'),1,t.today(),t.id('bank'),'cash',null,gen_random_uuid()) $q$, 'plan does not include', 'paid features stop after expiry');

-- ------------------------------------------------ administration, demo, integrity
reset role;
insert into platform_admins values (t.id('bob'));
set local role authenticated; select t.login('bob');
select t.ok((public.admin_overview()->>'revenue_total')::numeric > 0 and (select count(*) = 0 from transactions), 'a platform admin sees revenue but no tenant transactions');
select public.admin_set_suspended(t.id('alice'), true, 'test');
select t.login('alice');
select t.ok((select count(*) = 0 from businesses) and (select count(*) = 0 from transactions), 'a suspended owner loses access');
select t.login('dina');
select t.put('demo', public.create_demo_workspace());
select t.ok((public.business_context(t.id('demo'))->'usage'->>'transactions')::int = 0 and (select count(*) > 100 from transactions where business_id = t.id('demo')), 'the demo workspace has data and uses no quota');
select t.ok((select is_demo from businesses where id = t.id('demo')), 'the demo workspace is labelled');
reset role;
select t.ok((select count(*) = 0 from financial_accounts a where current_balance <> (select coalesce(sum(case direction when 'debit' then amount else -amount end),0) from ledger_entries l where l.account_id = a.id)), 'every balance equals its ledger');
select t.ok((select count(*) = 0 from pg_tables where schemaname = 'public' and not rowsecurity), 'every table has RLS enabled');
set local role anon; select set_config('request.jwt.claims','{"role":"anon"}',true);
select t.fails($q$ select * from public.businesses $q$, 'permission denied', 'signed-out visitors cannot read businesses');
select t.fails($q$ select public.create_business('{}') $q$, 'permission denied', 'signed-out visitors cannot call functions');
rollback;
