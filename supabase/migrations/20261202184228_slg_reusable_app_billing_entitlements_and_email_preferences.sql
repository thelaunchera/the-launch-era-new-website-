alter table public.slg_product_settings
  add column if not exists stripe_product_id text,
  add column if not exists stripe_price_id text,
  add column if not exists stripe_price_status text,
  add column if not exists app_url text,
  add column if not exists description text not null default '',
  add column if not exists access_requires_auth boolean not null default true,
  add column if not exists welcome_email_enabled boolean not null default true,
  add column if not exists followup_email_enabled boolean not null default true;

update public.slg_product_settings set app_url=case id when 'self-love-gym-free' then 'https://app.thelaunchera.com/self-love-gym/' when 'better-eating' then 'https://thelaunchera.com/eating/' else app_url end,description=case id when 'self-love-gym-free' then 'Beginner-friendly free workout app.' when 'better-eating' then 'Weekly meal planner, recipes and grocery list.' else description end where id in ('self-love-gym-free','better-eating');

create table if not exists public.slg_app_entitlements (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 app_id text not null references public.slg_product_settings(id) on delete cascade,
 status text not null default 'inactive' check(status in ('active','trialing','past_due','canceled','expired','inactive')),
 stripe_customer_id text,stripe_subscription_id text,stripe_checkout_session_id text,stripe_payment_intent_id text,stripe_price_id text,
 current_period_end timestamptz,access_granted_at timestamptz,updated_at timestamptz not null default now(),unique(user_id,app_id)
);
create index if not exists slg_app_entitlements_user_app_idx on public.slg_app_entitlements(user_id,app_id,status);
alter table public.slg_app_entitlements enable row level security;
grant select on public.slg_app_entitlements to authenticated;
drop policy if exists slg_app_entitlements_owner_read on public.slg_app_entitlements;
create policy slg_app_entitlements_owner_read on public.slg_app_entitlements for select to authenticated using(user_id=(select auth.uid()));

create table if not exists public.slg_app_billing_events(stripe_event_id text primary key,event_type text not null,app_id text,processed_at timestamptz not null default now());
alter table public.slg_app_billing_events enable row level security;
revoke all on public.slg_app_billing_events from anon,authenticated;

create table if not exists public.slg_app_email_preferences(
 user_id uuid not null references auth.users(id) on delete cascade,app_id text not null references public.slg_product_settings(id) on delete cascade,
 welcome_sent_at timestamptz,marketing_consent boolean not null default false,followups_enabled boolean not null default false,
 locale text not null default 'en' check(locale in ('en','es')),updated_at timestamptz not null default now(),primary key(user_id,app_id)
);
alter table public.slg_app_email_preferences enable row level security;
grant select,insert,update on public.slg_app_email_preferences to authenticated;
drop policy if exists slg_app_email_preferences_owner_all on public.slg_app_email_preferences;
create policy slg_app_email_preferences_owner_all on public.slg_app_email_preferences for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

create table if not exists public.slg_app_email_events(
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 app_id text not null references public.slg_product_settings(id) on delete cascade,
 event_type text not null check(event_type in ('welcome','day_1','day_3','custom')),
 status text not null default 'queued' check(status in ('queued','sent','skipped','failed')),
 scheduled_at timestamptz not null default now(),sent_at timestamptz,provider_message_id text,created_at timestamptz not null default now(),
 unique(user_id,app_id,event_type)
);
alter table public.slg_app_email_events enable row level security;
revoke all on public.slg_app_email_events from anon,authenticated;

insert into public.slg_product_settings(id,name,price_usd,access_mode,billing_period,public_status,app_url,description,access_requires_auth)
values('self-love-gym-free','Self Love Gym · Free Workout App',0,'free',null,'published','https://app.thelaunchera.com/self-love-gym/','Beginner-friendly free workout app.',true),('better-eating','Better Eating · Meal Prep Planner',0,'free',null,'published','https://thelaunchera.com/eating/','Weekly meal planner, recipes and grocery list.',true)
on conflict(id) do update set app_url=coalesce(public.slg_product_settings.app_url,excluded.app_url),description=case when public.slg_product_settings.description='' then excluded.description else public.slg_product_settings.description end;
