-- Self Love Gym Coach Desk: Stripe Connect direct payments.
-- Additive only: preserves existing coach_workspaces and platform coach_subscriptions.

create table if not exists public.coach_stripe_accounts (
  coach_id uuid primary key references auth.users(id) on delete cascade,
  stripe_account_id text not null unique,
  country text not null default 'US' check (country ~ '^[A-Z]{2}$'),
  details_submitted boolean not null default false,
  charges_enabled boolean not null default false,
  payouts_enabled boolean not null default false,
  requirements_due jsonb not null default '[]'::jsonb,
  disabled_reason text,
  livemode boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coach_services (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  membership_id text not null,
  name text not null,
  description text not null default '',
  amount integer not null check (amount > 0),
  currency text not null default 'usd' check (currency = lower(currency) and length(currency) = 3),
  billing_interval text not null check (billing_interval in ('one_time','week','month')),
  stripe_product_id text not null,
  stripe_price_id text not null unique,
  version integer not null check (version > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (coach_id, membership_id, version)
);
create index if not exists coach_services_owner_membership_idx
  on public.coach_services (coach_id, membership_id, active, version desc);

create table if not exists public.coach_client_subscriptions (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  stripe_account_id text not null,
  stripe_subscription_id text not null unique,
  stripe_customer_id text,
  client_id text,
  membership_id text,
  status text not null default 'incomplete'
    check (status in ('active','trialing','incomplete','incomplete_expired','past_due','canceled','unpaid','paused')),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  latest_invoice_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists coach_client_subscriptions_owner_idx
  on public.coach_client_subscriptions (coach_id, updated_at desc);

create table if not exists public.coach_payments (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  stripe_account_id text not null,
  client_id text,
  membership_id text,
  stripe_payment_intent_id text unique,
  stripe_checkout_session_id text unique,
  stripe_invoice_id text unique,
  stripe_charge_id text unique,
  stripe_subscription_id text,
  amount integer not null default 0 check (amount >= 0),
  amount_refunded integer not null default 0 check (amount_refunded >= 0),
  currency text not null default 'usd',
  status text not null
    check (status in ('succeeded','failed','refunded','partially_refunded','pending')),
  payment_type text not null check (payment_type in ('one_time','subscription')),
  customer_email text,
  description text not null default '',
  paid_at timestamptz,
  refunded_at timestamptz,
  event_created bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists coach_payments_owner_created_idx
  on public.coach_payments (coach_id, created_at desc);
create index if not exists coach_payments_owner_client_idx
  on public.coach_payments (coach_id, client_id, created_at desc);

create table if not exists public.coach_stripe_events (
  id uuid primary key default gen_random_uuid(),
  stripe_event_id text not null unique,
  event_type text not null,
  stripe_account_id text,
  status text not null default 'processing'
    check (status in ('processing','processed','failed')),
  error_code text,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists coach_stripe_events_status_idx
  on public.coach_stripe_events (status, created_at);

alter table public.coach_stripe_accounts enable row level security;
alter table public.coach_services enable row level security;
alter table public.coach_client_subscriptions enable row level security;
alter table public.coach_payments enable row level security;
alter table public.coach_stripe_events enable row level security;

drop policy if exists "Coaches read own Stripe account" on public.coach_stripe_accounts;
create policy "Coaches read own Stripe account"
  on public.coach_stripe_accounts for select to authenticated
  using ((select auth.uid()) = coach_id and (select public.coach_is_approved()));

drop policy if exists "Coaches read own Stripe services" on public.coach_services;
create policy "Coaches read own Stripe services"
  on public.coach_services for select to authenticated
  using ((select auth.uid()) = coach_id and (select public.coach_is_approved()));

drop policy if exists "Coaches read own client subscriptions" on public.coach_client_subscriptions;
create policy "Coaches read own client subscriptions"
  on public.coach_client_subscriptions for select to authenticated
  using ((select auth.uid()) = coach_id and (select public.coach_is_approved()));

drop policy if exists "Coaches read own Stripe payments" on public.coach_payments;
create policy "Coaches read own Stripe payments"
  on public.coach_payments for select to authenticated
  using ((select auth.uid()) = coach_id and (select public.coach_is_approved()));

revoke all on public.coach_stripe_accounts, public.coach_services,
  public.coach_client_subscriptions, public.coach_payments, public.coach_stripe_events
  from anon, authenticated;
grant select on public.coach_stripe_accounts, public.coach_services,
  public.coach_client_subscriptions, public.coach_payments to authenticated;
grant all on public.coach_stripe_accounts, public.coach_services,
  public.coach_client_subscriptions, public.coach_payments, public.coach_stripe_events
  to service_role;
