-- Guard connected-account and subscription state against out-of-order Stripe events.
alter table public.coach_stripe_accounts
  add column if not exists last_event_created bigint not null default 0;
alter table public.coach_client_subscriptions
  add column if not exists event_created bigint not null default 0;
