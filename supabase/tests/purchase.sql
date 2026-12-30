-- One product, paid once: buying, failed and repeated payments, refunds, and what replaced the monthly plans.
\ir prelude.sql
-- plpgsql, so it sees changes made earlier in the same statement.
create function t.code(p text) returns text language plpgsql as $$ begin return (private.effective_plan(t.id(p))).code; end $$;
create function t.inv(p_user text) returns text language plpgsql as $$ begin perform t.login(p_user); return (public.create_purchase_invoice()).order_id; end $$;
create function t.pay(o text, st text, k text, raw text default 'settlement') returns text language sql as $$
  select public.apply_invoice_payment(o, st, (select amount from public.invoices where order_id = o), o||k, null, 'credit_card', jsonb_build_object('transaction_status', raw)) $$;
create temp table o (k text, v text);

select t.ok((select count(*) = 2 from subscription_plans) and (select count(*) = 1 from subscription_plans where is_active and price > 0), 'there is one product to buy');
select t.ok((select features = (select jsonb_object_agg(f, true) from unnest(array['receivables','full_reports','export','advanced_charts','multi_user','ai','advanced_analytics','branches','access_control','consolidated','priority_support']) f)
  and max_businesses is null and max_transactions_per_month is null from subscription_plans where code = 'full'), 'it includes every feature without limits on businesses or transactions');

-- ------------------------------------------------ not for sale until a price is set
update subscription_plans set is_active = false where code = 'full';
select t.fails($q$ select t.inv('alice') $q$, 'not for sale', 'nothing can be bought before it is on sale');
update subscription_plans set is_active = true where code = 'full';

-- ------------------------------------------------ paying
insert into o select 'a', t.inv('alice');
select t.ok(t.inv('alice') = (select v from o where k='a'), 'an open invoice is used again');
select t.ok(public.apply_invoice_payment((select v from o where k='a'),'paid',1,'mm',null,'qris','{}') = 'amount_mismatch' and t.code('alice') = 'free', 'a wrong amount opens nothing');
select t.ok(t.pay((select v from o where k='a'),'pending','1','pending') = 'noted' and t.code('alice') = 'free', 'a pending payment opens nothing');
select t.ok(t.pay((select v from o where k='a'),'failed','2','deny') = 'failed' and t.code('alice') = 'free', 'a denied payment opens nothing');
select t.ok(t.pay((select v from o where k='a'),'paid','3') = 'activated', 'a retry on the same invoice that succeeds opens the full version');
select t.ok(t.code('alice') = 'full' and (select period_end is null from subscriptions where user_id = t.id('alice')), 'the purchase has no end date');
update subscriptions set period_start = now() - interval '10 years' where user_id = t.id('alice');
select t.ok(t.code('alice') = 'full', 'it still works ten years later');
select t.login('alice');
select t.ok((public.my_purchase()->'plan'->>'code') = 'full' and public.my_purchase()->>'bought_at' is not null, 'the owner sees the purchase');
select t.fails($q$ select t.inv('alice') $q$, 'already own', 'it cannot be bought again');
select t.ok(public.refresh_all_notifications() >= 0 and (select count(*) = 1 from notifications where user_id = t.id('alice') and type = 'subscription'), 'there are no renewal reminders');

-- ------------------------------------------------ price changes and paying twice
insert into o select 'b1', t.inv('bob');
update subscription_plans set price = price + 50000 where code = 'full';
insert into o select 'b2', t.inv('bob');
select t.ok((select count(distinct amount) = 2 from invoices where user_id = t.id('bob')), 'a new price needs a new invoice');
select t.ok(t.pay((select v from o where k='b1'),'paid','1') = 'activated', 'an invoice made before the price change is still honoured');
select t.ok(t.pay((select v from o where k='b2'),'paid','1') = 'paid_twice', 'a second payment is reported');
select t.ok(t.pay((select v from o where k='b1'),'refunded','2','refund') = 'refunded' and t.code('bob') = 'full', 'refunding one of two payments keeps the full version');
select t.ok(t.pay((select v from o where k='b2'),'refunded','2','refund') = 'refunded' and t.code('bob') = 'free', 'refunding both ends it');
insert into o select 'e', t.inv('evi');
select t.pay((select v from o where k='e'),'paid','1','capture');
select t.ok(t.pay((select v from o where k='e'),'failed','2','cancel') = 'refunded' and t.code('evi') = 'free', 'a card payment cancelled after capture ends it');

-- ------------------------------------------------ months bought before the change
insert into subscription_plans (code, name, price, features, is_active) values ('business','Business',990000,'{"multi_user":true}',false);
insert into subscriptions (user_id, plan_id, price_paid, period_start, period_end) select t.id('frank'), id, price, now() - interval '1 day', now() + interval '29 days' from subscription_plans where code = 'business';
select t.ok(t.code('frank') = 'business', 'a month that was already paid keeps running');
select t.ok(t.buy('frank') = 'activated' and t.code('frank') = 'full', 'its owner can buy the full version, which wins over the month');
insert into invoices (order_id, user_id, plan_id, kind, plan_price, amount) select 'OLD', t.id('carl'), id, 'new', price, price from subscription_plans where code = 'business';
select t.ok(t.pay('OLD','paid','1') = 'retired_plan' and t.code('carl') = 'free', 'an old monthly invoice cannot open the full version');

-- ------------------------------------------------ the AI limit after buying
insert into businesses (owner_id, name, category, business_type) values (t.id('alice'),'Toko','x','x');
select t.put('biz', id) from businesses where owner_id = t.id('alice');
insert into business_members (business_id, user_id, role) values (t.id('biz'), t.id('alice'), 'owner');
insert into ai_usage_logs (business_id, owner_id, user_id, question, status) select t.id('biz'), t.id('alice'), t.id('alice'), 'q', 'completed' from generate_series(1,100);
select t.login('alice');
select t.fails($q$ select public.ai_begin(t.id('biz'), 'one more') $q$, 'used all 100', 'the monthly AI limit also holds after buying');

-- ------------------------------------------------ administration
insert into platform_admins values (t.id('dina'));
set local role authenticated; select t.login('dina');
select t.ok((public.admin_overview()->>'buyers')::int >= 2 and (select count(*) = 1 from public.admin_purchases('active',25,0) where email = 'alice@test.local' and price_paid > 0), 'an admin sees buyers and purchases');
select t.login('bob');
select t.fails($q$ select * from public.admin_purchases('',25,0) $q$, 'permission', 'others cannot');
rollback;
