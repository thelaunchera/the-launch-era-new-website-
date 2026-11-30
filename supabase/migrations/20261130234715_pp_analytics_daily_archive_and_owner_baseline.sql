-- Preserve the existing Pop & Peel analytics as a dated baseline.
-- New events remain active and are counted in the current reporting window.
alter table public.pp_analytics_events
  add column if not exists is_archived boolean not null default false,
  add column if not exists archived_at timestamptz;

update public.pp_analytics_events
set is_archived = true,
    archived_at = coalesce(archived_at, now())
where is_archived = false
  and created_at <= '2026-11-30 23:47:15.925043+00'::timestamptz;

create or replace view public.pp_analytics_daily_archive
with (security_invoker = true) as
select
  (created_at at time zone 'America/New_York')::date as day,
  count(*) filter (where event_name = 'page_view')::bigint as page_views,
  count(distinct session_id) filter (where event_name = 'page_view')::bigint as sessions,
  count(*) filter (where event_name = 'view_item')::bigint as product_views,
  count(*) filter (where event_name = 'add_to_cart')::bigint as add_to_cart,
  count(*) filter (where event_name = 'begin_checkout')::bigint as checkouts,
  count(*) filter (where event_name = 'freebie_requested')::bigint as freebies
from public.pp_analytics_events
group by 1;

grant select on public.pp_analytics_daily_archive to authenticated;
