create table if not exists public.slg_freebie_orders (
 id uuid primary key default gen_random_uuid(),
 email text not null check (email = lower(btrim(email)) and length(email) between 6 and 180),
 full_name text not null default '' check (length(full_name) <= 120),
 freebie_key text not null default 'free_workout_app' check (freebie_key in ('free_workout_app')),
 source text not null default 'self-love-gym-landing',
 locale text not null default 'en' check (locale in ('en','es')),
 consent boolean not null default false,
 delivery_status text not null default 'pending' check (delivery_status in ('pending','sent','failed')),
 make_status text,
 delivered_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists slg_freebie_orders_created_idx on public.slg_freebie_orders(created_at desc);
create index if not exists slg_freebie_orders_email_idx on public.slg_freebie_orders(email);
create table if not exists public.slg_studio_notifications (
 id uuid primary key default gen_random_uuid(),
 kind text not null check (kind in ('freebie_order','delivery_failed','subscription','inquiry','system')),
 title text not null check (length(title) between 1 and 180),
 body text not null default '' check (length(body) <= 1000),
 related_id uuid,
 read_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists slg_studio_notifications_created_idx on public.slg_studio_notifications(created_at desc);
alter table public.slg_freebie_orders enable row level security;
alter table public.slg_studio_notifications enable row level security;
drop policy if exists slg_admin_read_freebie_orders on public.slg_freebie_orders;
create policy slg_admin_read_freebie_orders on public.slg_freebie_orders for select to authenticated using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()));
drop policy if exists slg_admin_read_notifications on public.slg_studio_notifications;
create policy slg_admin_read_notifications on public.slg_studio_notifications for select to authenticated using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()));
drop policy if exists slg_admin_update_notifications on public.slg_studio_notifications;
create policy slg_admin_update_notifications on public.slg_studio_notifications for update to authenticated using (exists (select 1 from public.app_admins a where a.user_id = auth.uid())) with check (exists (select 1 from public.app_admins a where a.user_id = auth.uid()));
drop policy if exists slg_admin_read_usage_events on public.slg_usage_events;
create policy slg_admin_read_usage_events on public.slg_usage_events for select to authenticated using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()));
create or replace function public.slg_make_freebie_webhook_url() returns text language sql security definer set search_path=public,vault as $$ select decrypted_secret from vault.decrypted_secrets where name='slg_make_freebie_webhook' limit 1 $$;
revoke all on function public.slg_make_freebie_webhook_url() from public, anon, authenticated;
grant execute on function public.slg_make_freebie_webhook_url() to service_role;
