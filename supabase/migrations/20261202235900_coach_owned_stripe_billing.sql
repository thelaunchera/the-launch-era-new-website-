-- Coach-owned Stripe billing. This is intentionally separate from Stripe Connect.
-- Stripe API and webhook credentials are encrypted in Edge Functions, never exposed through the Data API.

create table if not exists public.coach_owned_stripe_connections (
  coach_id uuid primary key references auth.users(id) on delete cascade,
  stripe_account_id text not null,
  livemode boolean not null default false,
  api_key_ciphertext text not null,
  webhook_secret_ciphertext text not null,
  connection_status text not null default 'connected'
    check (connection_status in ('connected','needs_attention','disconnected')),
  last_sync_at timestamptz,
  last_webhook_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.coach_owned_stripe_connections enable row level security;
revoke all on public.coach_owned_stripe_connections from anon, authenticated;
grant all on public.coach_owned_stripe_connections to service_role;

create table if not exists public.coach_owned_payment_links (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  client_id text,
  membership_id text,
  stripe_payment_link_id text not null,
  stripe_product_id text,
  stripe_price_id text,
  url text not null,
  name text not null,
  amount_cents integer not null check (amount_cents > 0),
  currency text not null default 'usd',
  billing_interval text not null check (billing_interval in ('week','month','one_time')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (coach_id, stripe_payment_link_id)
);
alter table public.coach_owned_payment_links enable row level security;
create index if not exists coach_owned_payment_links_coach_created_idx
  on public.coach_owned_payment_links (coach_id, created_at desc);
drop policy if exists "Coaches read own owned Stripe payment links" on public.coach_owned_payment_links;
create policy "Coaches read own owned Stripe payment links"
  on public.coach_owned_payment_links for select to authenticated
  using (coach_id = (select auth.uid()) and (select public.coach_is_approved()));
revoke insert, update, delete on public.coach_owned_payment_links from anon, authenticated;
grant select on public.coach_owned_payment_links to authenticated;
grant all on public.coach_owned_payment_links to service_role;

create table if not exists public.coach_owned_subscriptions (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  client_id text,
  membership_id text,
  payment_link_id uuid references public.coach_owned_payment_links(id) on delete set null,
  stripe_subscription_id text not null,
  stripe_customer_id text,
  status text not null default 'incomplete',
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  event_created bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (coach_id, stripe_subscription_id)
);
alter table public.coach_owned_subscriptions enable row level security;
drop policy if exists "Coaches read own owned Stripe subscriptions" on public.coach_owned_subscriptions;
create policy "Coaches read own owned Stripe subscriptions"
  on public.coach_owned_subscriptions for select to authenticated
  using (coach_id = (select auth.uid()) and (select public.coach_is_approved()));
revoke insert, update, delete on public.coach_owned_subscriptions from anon, authenticated;
grant select on public.coach_owned_subscriptions to authenticated;
grant all on public.coach_owned_subscriptions to service_role;

create table if not exists public.coach_owned_payments (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  payment_link_id uuid references public.coach_owned_payment_links(id) on delete set null,
  client_id text,
  membership_id text,
  stripe_event_id text not null,
  stripe_checkout_session_id text,
  stripe_payment_intent_id text,
  stripe_invoice_id text,
  stripe_subscription_id text,
  amount_cents integer not null default 0,
  amount_refunded_cents integer not null default 0,
  currency text not null default 'usd',
  status text not null check (status in ('paid','failed','refunded','partially_refunded','pending')),
  customer_email text,
  description text not null default '',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (coach_id, stripe_event_id),
  unique (coach_id, stripe_checkout_session_id),
  unique (coach_id, stripe_invoice_id)
);
alter table public.coach_owned_payments enable row level security;
create index if not exists coach_owned_payments_coach_created_idx
  on public.coach_owned_payments (coach_id, created_at desc);
drop policy if exists "Coaches read own owned Stripe payments" on public.coach_owned_payments;
create policy "Coaches read own owned Stripe payments"
  on public.coach_owned_payments for select to authenticated
  using (coach_id = (select auth.uid()) and (select public.coach_is_approved()));
revoke insert, update, delete on public.coach_owned_payments from anon, authenticated;
grant select on public.coach_owned_payments to authenticated;
grant all on public.coach_owned_payments to service_role;

create table if not exists public.coach_owned_stripe_events (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  stripe_event_id text not null,
  event_type text not null,
  event_created bigint not null default 0,
  status text not null default 'processing' check (status in ('processing','processed','failed')),
  processed_at timestamptz not null default now(),
  unique (coach_id, stripe_event_id)
);
alter table public.coach_owned_stripe_events enable row level security;
revoke all on public.coach_owned_stripe_events from anon, authenticated;
grant all on public.coach_owned_stripe_events to service_role;

-- Safe status-only view: the encrypted API/webhook credentials are never selectable by a coach.
create or replace view public.coach_owned_stripe_connection_status
with (security_barrier = true) as
select coach_id, stripe_account_id, livemode, connection_status, last_sync_at, last_webhook_at, created_at, updated_at
from public.coach_owned_stripe_connections
where coach_id = auth.uid() and public.coach_is_approved();
revoke all on public.coach_owned_stripe_connection_status from anon;
grant select on public.coach_owned_stripe_connection_status to authenticated;

comment on table public.coach_owned_stripe_connections is
  'Standalone coach-owned Stripe accounts. Encrypted credentials are backend-only. Not Stripe Connect.';
