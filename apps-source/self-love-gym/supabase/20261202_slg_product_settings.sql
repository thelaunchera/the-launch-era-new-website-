-- Self Love Gym Studio product pricing metadata.
-- The public row exposes only non-sensitive product pricing status; writes are restricted to app_admins.
create table if not exists public.slg_product_settings (
  id text primary key check (id ~ '^[a-z0-9-]{2,80}$'),
  name text not null check (length(btrim(name)) between 2 and 120),
  price_usd numeric(8,2) not null default 0 check (price_usd >= 0 and price_usd <= 99999),
  access_mode text not null default 'free' check (access_mode in ('free','paid')),
  billing_period text null check (billing_period is null or billing_period in ('one_time','month','year')),
  public_status text not null default 'published' check (public_status in ('published','hidden','draft')),
  updated_at timestamptz not null default now(),
  updated_by uuid null references auth.users(id)
);
alter table public.slg_product_settings enable row level security;
grant select on public.slg_product_settings to anon, authenticated;
grant insert, update on public.slg_product_settings to authenticated;
drop policy if exists slg_product_settings_public_read on public.slg_product_settings;
create policy slg_product_settings_public_read
  on public.slg_product_settings for select
  to anon, authenticated
  using (id = 'better-eating');
drop policy if exists slg_product_settings_admin_insert on public.slg_product_settings;
create policy slg_product_settings_admin_insert
  on public.slg_product_settings for insert
  to authenticated
  with check (exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())));
drop policy if exists slg_product_settings_admin_update on public.slg_product_settings;
create policy slg_product_settings_admin_update
  on public.slg_product_settings for update
  to authenticated
  using (exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())));
insert into public.slg_product_settings (id,name,price_usd,access_mode,billing_period,public_status)
values ('better-eating','Better Eating',0,'free',null,'published')
on conflict (id) do nothing;
