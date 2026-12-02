create table if not exists public.slg_billing_settings (
  singleton boolean primary key default true check (singleton),
  stripe_product_id text not null,
  active_price_id text not null,
  currency text not null default 'usd',
  trial_period_days integer not null default 0 check (trial_period_days between 0 and 365),
  allow_promotion_codes boolean not null default true,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.slg_billing_settings
  (singleton, stripe_product_id, active_price_id, currency, trial_period_days, allow_promotion_codes)
values
  (true, 'prod_VfarvqZIixQvYy', 'price_1UiItsCnlGzKRSIMKSW16RXl', 'usd', 0, true)
on conflict (singleton) do nothing;

create table if not exists public.slg_billing_prices (
  stripe_price_id text primary key,
  amount integer not null check (amount >= 50),
  currency text not null default 'usd',
  billing_interval text not null default 'month' check (billing_interval = 'month'),
  status text not null default 'active' check (status in ('active','legacy','archived')),
  created_at timestamptz not null default now()
);

insert into public.slg_billing_prices (stripe_price_id, amount, currency, billing_interval, status)
values
  ('price_1UiItsCnlGzKRSIMKSW16RXl', 499, 'usd', 'month', 'active'),
  ('price_1UeFfsCnlGzKRSIMSwIvk1Y4', 299, 'usd', 'month', 'legacy')
on conflict (stripe_price_id) do nothing;

create unique index if not exists slg_billing_prices_one_active_idx
  on public.slg_billing_prices ((status))
  where status = 'active';

create table if not exists public.slg_billing_offers (
  id uuid primary key default gen_random_uuid(),
  stripe_coupon_id text not null unique,
  stripe_promotion_code_id text not null unique,
  code text not null unique,
  name text not null,
  discount_type text not null check (discount_type in ('percent','amount')),
  discount_value numeric(10,2) not null check (discount_value > 0),
  currency text,
  duration text not null check (duration in ('once','repeating','forever')),
  duration_in_months integer,
  max_redemptions integer,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (
    (duration = 'repeating' and duration_in_months between 1 and 24)
    or (duration <> 'repeating' and duration_in_months is null)
  )
);

alter table public.slg_billing_settings enable row level security;
alter table public.slg_billing_prices enable row level security;
alter table public.slg_billing_offers enable row level security;
revoke all on public.slg_billing_settings from anon, authenticated;
revoke all on public.slg_billing_prices from anon, authenticated;
revoke all on public.slg_billing_offers from anon, authenticated;

create or replace function public.coach_is_approved()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select (select auth.uid()) is not null and (
    exists (
      select 1 from public.app_admins a
      where a.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from auth.users u
      join public.coach_subscriptions s
        on s.email = lower(btrim(u.email))
      join public.slg_billing_prices p
        on p.stripe_price_id = s.price_id
       and p.status in ('active','legacy')
      where u.id = (select auth.uid())
        and u.email_confirmed_at is not null
        and s.status in ('active','trialing')
        and s.checkout_verified = true
        and s.current_period_end > now()
    )
  );
$function$;
