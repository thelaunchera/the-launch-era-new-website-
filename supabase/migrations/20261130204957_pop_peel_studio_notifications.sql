create table if not exists public.studio_notifications (
  id uuid primary key default gen_random_uuid(),
  event_key text not null unique,
  event_type text not null check (event_type in ('purchase','freebie')),
  title text not null,
  message text not null,
  customer_email text,
  amount_cents integer,
  currency text not null default 'USD',
  metadata jsonb not null default '{}'::jsonb,
  email_status text not null default 'pending' check (email_status in ('pending','sent','failed','not_configured')),
  email_provider_id text,
  email_sent_at timestamptz,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
alter table public.studio_notifications enable row level security;
revoke all on public.studio_notifications from anon;
grant select, update on public.studio_notifications to authenticated;
drop policy if exists "Studio admins can read notifications" on public.studio_notifications;
create policy "Studio admins can read notifications"
  on public.studio_notifications for select to authenticated
  using (exists (select 1 from public.studio_admins a where a.user_id = (select auth.uid())));
drop policy if exists "Studio admins can mark notifications read" on public.studio_notifications;
create policy "Studio admins can mark notifications read"
  on public.studio_notifications for update to authenticated
  using (exists (select 1 from public.studio_admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.studio_admins a where a.user_id = (select auth.uid())));
insert into public.studio_settings(key,value)
values ('admin_notification_email', to_jsonb('dailinsegura17@gmail.com'::text))
on conflict (key) do update set value = excluded.value;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='studio_notifications') then
    alter publication supabase_realtime add table public.studio_notifications;
  end if;
end $$;
