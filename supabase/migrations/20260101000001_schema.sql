-- Finance Business Manager: core schema.
-- Money is numeric(18,2). Every business-owned table carries business_id, and
-- composite foreign keys stop a row from pointing at another tenant's record.

create schema if not exists private;

create type public.member_role as enum ('owner','admin','accountant','cashier','viewer');
create type public.transaction_type as enum ('income','expense','transfer','asset_purchase');
create type public.category_kind as enum ('income','expense');
create type public.account_type as enum ('cash','bank','ewallet','other');
create type public.accounting_basis as enum ('cash','accrual');
create type public.payment_method as enum ('cash','bank_transfer','qris','debit_card','credit_card','ewallet','other');
create type public.invoice_status as enum ('pending','paid','failed','expired','refunded');
create type public.ticket_status as enum ('open','in_progress','resolved','closed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '' check (length(full_name) <= 120),
  phone text check (length(phone) <= 30),
  avatar_path text,
  suspended_at timestamptz,
  suspended_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_email_idx on public.profiles (lower(email));

-- Platform staff. Deliberately unrelated to business roles; rows are added by SQL only.
create table public.platform_admins (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null default '',
  price numeric(18,2) not null check (price >= 0),
  max_businesses int check (max_businesses > 0),              -- null = unlimited
  max_transactions_per_month int check (max_transactions_per_month > 0),
  ai_monthly_quota int not null default 0 check (ai_monthly_quota >= 0),
  features jsonb not null default '{}',
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.subscription_plans (code,name,description,price,max_businesses,max_transactions_per_month,ai_monthly_quota,features,sort_order) values
('free','Free','For getting your books in order',0,1,50,0,'{}',0),
('pro','Pro','For a growing single business',49000,1,null,0,
 '{"receivables":true,"full_reports":true,"export":true,"advanced_charts":true}',1),
('business','Business','For teams and owners with several businesses',99000,null,null,100,
 '{"receivables":true,"full_reports":true,"export":true,"advanced_charts":true,"multi_user":true,"ai":true,"advanced_analytics":true}',2),
('enterprise','Enterprise','For multi-branch companies',299000,null,null,500,
 '{"receivables":true,"full_reports":true,"export":true,"advanced_charts":true,"multi_user":true,"ai":true,"advanced_analytics":true,"branches":true,"access_control":true,"consolidated":true,"priority_support":true}',3);

-- One row per paid period, so the table doubles as subscription history.
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id),
  status text not null default 'active' check (status in ('active','replaced','refunded')),
  price_paid numeric(18,2) not null default 0,
  period_start timestamptz not null,
  period_end timestamptz not null,
  cancel_at_period_end boolean not null default false,
  next_plan_id uuid references public.subscription_plans(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end >= period_start)
);
create index subscriptions_user_idx on public.subscriptions (user_id, period_end desc);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.subscription_plans(id),
  subscription_id uuid references public.subscriptions(id),
  kind text not null check (kind in ('new','renewal','upgrade')),
  plan_price numeric(18,2) not null,
  credit numeric(18,2) not null default 0,
  amount numeric(18,2) not null check (amount > 0),
  currency text not null default 'IDR',
  status public.invoice_status not null default 'pending',
  provider text not null default 'midtrans',
  provider_transaction_id text,
  payment_type text,
  redirect_url text,
  expires_at timestamptz not null default now() + interval '24 hours',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index invoices_user_idx on public.invoices (user_id, created_at desc);
create index invoices_status_idx on public.invoices (status, paid_at);

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_key text not null,
  order_id text not null,
  status text not null,
  payload jsonb not null,
  result text,
  created_at timestamptz not null default now(),
  unique (provider, event_key)
);

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  name text not null check (length(trim(name)) between 1 and 120),
  category text not null check (length(category) <= 60),
  business_type text not null check (length(business_type) <= 60),
  address text check (length(address) <= 500),
  phone text check (length(phone) <= 30),
  email text check (length(email) <= 200),
  tax_id text check (length(tax_id) <= 40),
  logo_path text,
  currency text not null default 'IDR' check (currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'Asia/Jakarta' check (timezone in ('Asia/Jakarta','Asia/Makassar','Asia/Jayapura')),
  accounting_basis public.accounting_basis not null default 'cash',
  monthly_profit_target numeric(18,2) check (monthly_profit_target >= 0),
  is_demo boolean not null default false,
  onboarding_completed boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index businesses_owner_idx on public.businesses (owner_id) where deleted_at is null;

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  address text check (length(address) <= 500),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, name)
);

create table public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.member_role not null,
  modules text[],                 -- null = everything the role allows
  branch_id uuid,                 -- set = transactions of this branch only
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, user_id),
  foreign key (business_id, branch_id) references public.branches(business_id, id),
  check (modules is null or modules <@ array['transactions','accounts','receivables','payables','assets','reports']),
  check (role <> 'owner' or (modules is null and branch_id is null))
);
create index business_members_user_idx on public.business_members (user_id);
create unique index one_owner_per_business on public.business_members (business_id) where role = 'owner';

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  email text not null check (email = lower(email) and email like '%_@_%'),
  role public.member_role not null check (role <> 'owner'),
  modules text[] check (modules is null or modules <@ array['transactions','accounts','receivables','payables','assets','reports']),
  invited_by uuid not null references public.profiles(id),
  status text not null default 'pending' check (status in ('pending','accepted','revoked')),
  expires_at timestamptz not null default now() + interval '7 days',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index invitations_pending_idx on public.invitations (business_id, email) where status = 'pending';

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  kind public.category_kind not null,
  name text not null check (length(trim(name)) between 1 and 60),
  statement_group text not null check (statement_group in ('revenue','other_income','cogs','operating','tax')),
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, kind, name),
  check ((kind = 'income') = (statement_group in ('revenue','other_income')))
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  phone text check (length(phone) <= 30),
  email text check (length(email) <= 200),
  address text check (length(address) <= 500),
  notes text check (length(notes) <= 2000),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id)
);
create unique index customers_name_idx on public.customers (business_id, lower(name)) where deleted_at is null;

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  phone text check (length(phone) <= 30),
  email text check (length(email) <= 200),
  address text check (length(address) <= 500),
  notes text check (length(notes) <= 2000),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id)
);
create unique index suppliers_name_idx on public.suppliers (business_id, lower(name)) where deleted_at is null;

create table public.financial_accounts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  type public.account_type not null,
  institution text check (length(institution) <= 80),
  account_number text check (length(account_number) <= 40),
  opening_balance numeric(18,2) not null default 0,
  opening_date date not null,
  current_balance numeric(18,2) not null default 0,  -- maintained only by the ledger trigger
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id)
);
create unique index financial_accounts_name_idx on public.financial_accounts (business_id, lower(name)) where archived_at is null;

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  number text not null,
  type public.transaction_type not null,
  transaction_date date not null,
  category_id uuid,
  description text not null check (length(trim(description)) between 1 and 300),
  amount numeric(18,2) not null check (amount > 0 and amount <= 9999999999999),
  payment_method public.payment_method not null default 'cash',
  account_id uuid not null,
  customer_id uuid,
  supplier_id uuid,
  party_name text,
  branch_id uuid,
  reference text check (length(reference) <= 80),
  notes text check (length(notes) <= 2000),
  source text not null default 'manual'
    check (source in ('manual','receivable_payment','payable_payment','asset','demo')),
  idempotency_key uuid,
  created_by uuid not null references public.profiles(id),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, number),
  unique (business_id, idempotency_key),
  foreign key (business_id, category_id) references public.categories(business_id, id),
  foreign key (business_id, account_id) references public.financial_accounts(business_id, id),
  foreign key (business_id, customer_id) references public.customers(business_id, id),
  foreign key (business_id, supplier_id) references public.suppliers(business_id, id),
  foreign key (business_id, branch_id) references public.branches(business_id, id),
  check ((type in ('income','expense')) = (category_id is not null))
);
create index transactions_date_idx on public.transactions (business_id, transaction_date desc, created_at desc) where deleted_at is null;
create index transactions_type_idx on public.transactions (business_id, type, transaction_date) where deleted_at is null;
create index transactions_category_idx on public.transactions (business_id, category_id, transaction_date) where deleted_at is null;
create index transactions_account_idx on public.transactions (business_id, account_id);
create index transactions_created_idx on public.transactions (business_id, created_at);
create index transactions_creator_idx on public.transactions (created_by);

create table public.transfers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  transaction_id uuid not null unique,
  from_account_id uuid not null,
  to_account_id uuid not null,
  amount numeric(18,2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  foreign key (business_id, transaction_id) references public.transactions(business_id, id) on delete cascade,
  foreign key (business_id, from_account_id) references public.financial_accounts(business_id, id),
  foreign key (business_id, to_account_id) references public.financial_accounts(business_id, id),
  check (from_account_id <> to_account_id)
);
create index transfers_to_idx on public.transfers (business_id, to_account_id);

-- Every movement of money. A debit raises a cash account, a credit lowers it.
create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  business_id uuid not null references public.businesses(id) on delete cascade,
  account_id uuid not null,
  transaction_id uuid,            -- null only for opening balances
  entry_date date not null,
  direction text not null check (direction in ('debit','credit')),
  amount numeric(18,2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  foreign key (business_id, account_id) references public.financial_accounts(business_id, id),
  foreign key (business_id, transaction_id) references public.transactions(business_id, id) on delete cascade,
  unique (transaction_id, account_id, direction)
);
create unique index ledger_opening_idx on public.ledger_entries (account_id) where transaction_id is null;
create index ledger_account_idx on public.ledger_entries (account_id, entry_date, seq);
create index ledger_business_idx on public.ledger_entries (business_id, entry_date);

create table public.transaction_attachments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  transaction_id uuid not null,
  path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes int not null,
  uploaded_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  foreign key (business_id, transaction_id) references public.transactions(business_id, id) on delete cascade
);
create index transaction_attachments_tx_idx on public.transaction_attachments (transaction_id);

create table public.receivables (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  customer_id uuid not null,
  category_id uuid not null,
  branch_id uuid,
  number text not null check (length(trim(number)) between 1 and 60),
  total_amount numeric(18,2) not null check (total_amount > 0 and total_amount <= 9999999999999),
  amount_paid numeric(18,2) not null default 0,
  issue_date date not null,
  due_date date not null,
  notes text check (length(notes) <= 2000),
  idempotency_key uuid,
  created_by uuid not null references public.profiles(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, idempotency_key),
  foreign key (business_id, customer_id) references public.customers(business_id, id),
  foreign key (business_id, category_id) references public.categories(business_id, id),
  foreign key (business_id, branch_id) references public.branches(business_id, id),
  check (amount_paid >= 0 and amount_paid <= total_amount),
  check (due_date >= issue_date)
);
create unique index receivables_number_idx on public.receivables (business_id, number) where deleted_at is null;
create index receivables_due_idx on public.receivables (business_id, due_date) where deleted_at is null;
create index receivables_issue_idx on public.receivables (business_id, issue_date) where deleted_at is null;
create index receivables_customer_idx on public.receivables (business_id, customer_id);

create table public.receivable_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  receivable_id uuid not null,
  transaction_id uuid not null unique,
  amount numeric(18,2) not null check (amount > 0),
  payment_date date not null,
  notes text check (length(notes) <= 2000),
  idempotency_key uuid not null,
  voided_at timestamptz,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (business_id, idempotency_key),
  foreign key (business_id, receivable_id) references public.receivables(business_id, id) on delete cascade,
  foreign key (business_id, transaction_id) references public.transactions(business_id, id)
);
create index receivable_payments_parent_idx on public.receivable_payments (receivable_id);

create table public.payables (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  supplier_id uuid not null,
  category_id uuid not null,
  branch_id uuid,
  number text not null check (length(trim(number)) between 1 and 60),
  total_amount numeric(18,2) not null check (total_amount > 0 and total_amount <= 9999999999999),
  amount_paid numeric(18,2) not null default 0,
  issue_date date not null,
  due_date date not null,
  notes text check (length(notes) <= 2000),
  idempotency_key uuid,
  created_by uuid not null references public.profiles(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, idempotency_key),
  foreign key (business_id, supplier_id) references public.suppliers(business_id, id),
  foreign key (business_id, category_id) references public.categories(business_id, id),
  foreign key (business_id, branch_id) references public.branches(business_id, id),
  check (amount_paid >= 0 and amount_paid <= total_amount),
  check (due_date >= issue_date)
);
create unique index payables_number_idx on public.payables (business_id, supplier_id, number) where deleted_at is null;
create index payables_due_idx on public.payables (business_id, due_date) where deleted_at is null;
create index payables_issue_idx on public.payables (business_id, issue_date) where deleted_at is null;
create index payables_supplier_idx on public.payables (business_id, supplier_id);

create table public.payable_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  payable_id uuid not null,
  transaction_id uuid not null unique,
  amount numeric(18,2) not null check (amount > 0),
  payment_date date not null,
  notes text check (length(notes) <= 2000),
  idempotency_key uuid not null,
  voided_at timestamptz,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (business_id, idempotency_key),
  foreign key (business_id, payable_id) references public.payables(business_id, id) on delete cascade,
  foreign key (business_id, transaction_id) references public.transactions(business_id, id)
);
create index payable_payments_parent_idx on public.payable_payments (payable_id);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  category text not null check (category in ('equipment','vehicles','furniture','electronics','buildings','other')),
  purchase_date date not null,
  purchase_price numeric(18,2) not null check (purchase_price >= 0 and purchase_price <= 9999999999999),
  current_value numeric(18,2) not null check (current_value >= 0 and current_value <= 9999999999999),
  condition text not null check (condition in ('new','good','fair','poor','broken')),
  description text check (length(description) <= 2000),
  attachment_path text,
  attachment_name text,
  transaction_id uuid,            -- the cash purchase, when it was paid from an account
  idempotency_key uuid,
  created_by uuid not null references public.profiles(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, idempotency_key),
  foreign key (business_id, transaction_id) references public.transactions(business_id, id)
);
create index assets_business_idx on public.assets (business_id) where deleted_at is null;

create table public.asset_history (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  asset_id uuid not null,
  event text not null,
  value numeric(18,2) not null,
  condition text not null,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  foreign key (business_id, asset_id) references public.assets(business_id, id) on delete cascade
);
create index asset_history_asset_idx on public.asset_history (asset_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null default '',
  link text,
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index activity_logs_business_idx on public.activity_logs (business_id, created_at desc);
create index activity_logs_created_idx on public.activity_logs (created_at desc);

create table public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  question text not null check (length(question) <= 2000),
  answer text,
  model text,
  input_tokens int,
  output_tokens int,
  status text not null default 'running' check (status in ('running','completed','failed')),
  created_at timestamptz not null default now()
);
create index ai_usage_owner_idx on public.ai_usage_logs (owner_id, created_at);
create index ai_usage_user_idx on public.ai_usage_logs (business_id, user_id, created_at);

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  subject text not null check (length(trim(subject)) between 3 and 150),
  category text not null default 'general' check (category in ('general','billing','technical','feature')),
  status public.ticket_status not null default 'open',
  is_priority boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index support_tickets_user_idx on public.support_tickets (user_id, created_at desc);
create index support_tickets_status_idx on public.support_tickets (status, is_priority desc, created_at);

create table public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  from_staff boolean not null default false,
  body text not null check (length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index support_messages_ticket_idx on public.support_ticket_messages (ticket_id, created_at);

create table public.error_logs (
  id uuid primary key default gen_random_uuid(),
  scope text not null,
  message text not null,
  detail text,
  created_at timestamptz not null default now()
);
create index error_logs_created_idx on public.error_logs (created_at desc);

create table private.document_counters (
  business_id uuid not null references public.businesses(id) on delete cascade,
  prefix text not null,
  n int not null,
  primary key (business_id, prefix)
);
create table private.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  hits int not null
);

-- Files are written and read only through the app server, which checks
-- permissions first, so these buckets have no client-facing storage policies.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
('attachments','attachments',false,4194304,array['image/jpeg','image/png','image/webp','application/pdf']),
('branding','branding',true,2097152,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
