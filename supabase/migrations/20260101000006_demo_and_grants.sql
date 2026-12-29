-- Optional demo workspace, clearly flagged with is_demo and never mixed with real books.
create function public.create_demo_workspace() returns uuid language plpgsql security definer set search_path = '' as $$
declare u uuid := private.active_user(); b uuid; t date; d date; a_cash uuid; a_bank uuid; a_wallet uuid; i int; m int; ms date; r record;
  c_sales uuid; c_service uuid; v uuid; tx uuid; cust uuid; sup uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('biz' || u::text, 0));
  select id into b from public.businesses where owner_id = u and is_demo and deleted_at is null;
  if found then return b; end if;
  b := private.new_business(u, '{"name":"Demo: Kopi Nusantara","category":"Restaurant","business_type":"Sole proprietorship","address":"Sample data","currency":"IDR"}', true);
  t := private.business_today(b); d := (date_trunc('month', t) - interval '4 months')::date;
  insert into public.financial_accounts (business_id, name, type, opening_balance, opening_date) values (b,'Cash drawer','cash',5000000,d) returning id into a_cash;
  insert into public.financial_accounts (business_id, name, type, institution, opening_balance, opening_date) values (b,'BCA business','bank','BCA',25000000,d) returning id into a_bank;
  insert into public.financial_accounts (business_id, name, type, institution, opening_balance, opening_date) values (b,'GoPay','ewallet','GoPay',1500000,d) returning id into a_wallet;
  perform private.set_opening(a_cash); perform private.set_opening(a_bank); perform private.set_opening(a_wallet);
  select id into c_sales from public.categories where business_id = b and name = 'Product Sales';
  select id into c_service from public.categories where business_id = b and name = 'Service Revenue';

  i := 0;
  while d <= t loop
    i := i + 1;
    if i % 2 = 0 then
      perform private.post_transaction(b,u,'income',d,c_sales,'Daily sales',(900000 + (i*37 % 11)*85000 + extract(isodow from d)::int*60000)::numeric,
        (case i % 4 when 0 then 'cash' else 'qris' end)::public.payment_method, case i % 4 when 0 then a_cash else a_bank end,null,null,null,null,null,null,null,'demo',null);
    end if;
    if i % 9 = 0 then perform private.post_transaction(b,u,'income',d,c_service,'Catering order',(1500000 + (i % 5)*350000)::numeric,'bank_transfer',a_bank,null,private.upsert_customer(b,'PT Maju Bersama'),null,'PT Maju Bersama',null,null,null,'demo',null); end if;
    if i % 6 = 0 then perform private.post_transaction(b,u,'expense',d,(select id from public.categories where business_id=b and name='Inventory Purchases'),'Coffee beans and milk',(1400000 + (i*13 % 7)*110000)::numeric,'bank_transfer',a_bank,null,null,private.upsert_supplier(b,'Toko Sumber Biji'),'Toko Sumber Biji',null,null,null,'demo',null); end if;
    if i % 10 = 0 then perform private.post_transaction(b,u,'expense',d,(select id from public.categories where business_id=b and name='Transportation'),'Delivery and fuel',(120000 + (i % 7)*15000)::numeric,'ewallet',a_wallet,null,null,null,null,null,null,null,'demo',null); end if;
    if i % 14 = 0 then perform private.post_transaction(b,u,'transfer',d,null,'Top up GoPay',500000,'bank_transfer',a_bank,a_wallet,null,null,null,null,null,null,'demo',null); end if;
    d := d + 1;
  end loop;
  for m in 0..4 loop
    ms := (date_trunc('month', t) - make_interval(months => m))::date;
    for r in select * from (values ('Rent','Shop rent',4500000,0),('Employee Salaries','Staff salaries',7200000,24),('Electricity','PLN',850000,9),('Internet','Fibre internet',375000,4),('Marketing','Instagram ads',650000 + m*50000,14)) x(cat,des,amt,off) loop
      if ms + r.off <= t then perform private.post_transaction(b,u,'expense',ms + r.off,(select id from public.categories where business_id=b and name=r.cat),r.des,r.amt::numeric,'bank_transfer',a_bank,null,null,null,null,null,null,null,'demo',null); end if;
    end loop;
  end loop;

  cust := private.upsert_customer(b,'Hotel Melati');
  insert into public.receivables (business_id, customer_id, category_id, number, total_amount, issue_date, due_date, created_by) values (b,cust,c_service,'INV-DEMO-1',4800000,t-40,t-10,u);
  insert into public.receivables (business_id, customer_id, category_id, number, total_amount, issue_date, due_date, created_by) values (b,private.upsert_customer(b,'PT Maju Bersama'),c_service,'INV-DEMO-2',3600000,t-12,t+2,u) returning id into v;
  tx := private.post_transaction(b,u,'income',t-5,c_service,'Payment for INV-DEMO-2',1600000,'bank_transfer',a_bank,null,null,null,'PT Maju Bersama','INV-DEMO-2',null,null,'receivable_payment',null);
  update public.transactions set created_at = now() - interval '2 months' where id = tx;
  insert into public.receivable_payments (business_id, receivable_id, transaction_id, amount, payment_date, idempotency_key, created_by) values (b,v,tx,1600000,t-5,gen_random_uuid(),u);
  update public.receivables set amount_paid = 1600000 where id = v;
  sup := private.upsert_supplier(b,'Toko Sumber Biji');
  insert into public.payables (business_id, supplier_id, category_id, number, total_amount, issue_date, due_date, created_by)
    values (b,sup,(select id from public.categories where business_id=b and name='Inventory Purchases'),'BILL-DEMO-1',2750000,t-8,t+6,u);
  insert into public.assets (business_id,name,category,purchase_date,purchase_price,current_value,condition,created_by) values
    (b,'Espresso machine','equipment',t-300,32000000,26500000,'good',u),(b,'Delivery motorbike','vehicles',t-500,18500000,13000000,'fair',u);
  insert into public.asset_history (business_id, asset_id, event, value, condition, created_by) select b, id, 'Added', current_value, condition, u from public.assets where business_id = b;
  return b;
end $$;

-- Final function grants: nothing is callable unless listed here.
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.allowed(text), private.my_businesses(), private.branch_ok(uuid,uuid),
  private.is_platform_admin(), private.today(text), private.display_name(uuid) to authenticated;
grant execute on all functions in schema public to service_role;
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname not in ('apply_invoice_payment','refresh_all_notifications','rate_limit') loop
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
