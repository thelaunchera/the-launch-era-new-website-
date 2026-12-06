alter table public.shop_checkout_attempts
  add column if not exists marketing_consent boolean not null default false,
  add column if not exists marketing_consent_at timestamptz;
