alter table public.coach_subscriptions
  add column if not exists checkout_completed_at timestamptz;

grant select on table public.coach_subscriptions to authenticated;

create table if not exists public.slg_checkout_archives (
  id uuid primary key default gen_random_uuid(),
  stripe_subscription_id text not null unique,
  stripe_customer_id text not null,
  email text,
  price_id text not null,
  status text not null,
  checkout_completed_at timestamptz not null,
  current_period_end timestamptz,
  archive_date date not null,
  archive_source text not null default 'manual' check (archive_source in ('manual','automatic')),
  archived_at timestamptz not null default now()
);

create index if not exists slg_checkout_archives_date_idx
  on public.slg_checkout_archives(archive_date desc, archived_at desc);

alter table public.slg_checkout_archives enable row level security;

drop policy if exists slg_admin_read_checkout_archives on public.slg_checkout_archives;
create policy slg_admin_read_checkout_archives
  on public.slg_checkout_archives
  for select to authenticated
  using (exists (select 1 from public.app_admins a where a.user_id = auth.uid()));

grant select on table public.slg_checkout_archives to authenticated;

create or replace function public.slg_archive_checkouts(
  p_archive_date date default ((now() at time zone 'America/New_York')::date)
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_archived integer := 0;
  v_source text := case when auth.uid() is null then 'automatic' else 'manual' end;
  v_start timestamptz := (p_archive_date::timestamp at time zone 'America/New_York');
  v_end timestamptz := ((p_archive_date + 1)::timestamp at time zone 'America/New_York');
begin
  if auth.uid() is not null and not exists (
    select 1 from public.app_admins a where a.user_id = auth.uid()
  ) then
    raise exception 'Studio admin access required' using errcode = '42501';
  end if;

  insert into public.slg_checkout_archives (
    stripe_subscription_id, stripe_customer_id, email, price_id, status,
    checkout_completed_at, current_period_end, archive_date, archive_source
  )
  select
    s.stripe_subscription_id, s.stripe_customer_id, s.email, s.price_id, s.status,
    s.checkout_completed_at, s.current_period_end, p_archive_date, v_source
  from public.coach_subscriptions s
  where s.checkout_verified = true
    and s.checkout_completed_at >= v_start
    and s.checkout_completed_at < v_end
  on conflict (stripe_subscription_id) do nothing;

  get diagnostics v_archived = row_count;
  return jsonb_build_object(
    'archive_date', p_archive_date,
    'archived_count', v_archived,
    'source', v_source
  );
end;
$$;

revoke all on function public.slg_archive_checkouts(date) from public, anon;
grant execute on function public.slg_archive_checkouts(date) to authenticated;

create extension if not exists pg_cron with schema pg_catalog;

do $$
declare
  v_job record;
begin
  for v_job in select jobid from cron.job where jobname = 'slg-daily-checkout-archive'
  loop
    perform cron.unschedule(v_job.jobid);
  end loop;

  perform cron.schedule(
    'slg-daily-checkout-archive',
    '5 5 * * *',
    $job$select public.slg_archive_checkouts((now() at time zone 'America/New_York')::date - 1);$job$
  );
end;
$$;
