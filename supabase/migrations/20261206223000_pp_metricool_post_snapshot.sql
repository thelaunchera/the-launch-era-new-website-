create table if not exists public.pp_metricool_post_snapshot (
 id uuid primary key default gen_random_uuid(),
 brand_key text not null check (brand_key = 'pop_and_peel'),
 metricool_brand_id text not null,
 metricool_post_id text not null,
 metricool_post_uuid text not null,
 notion_page_id text not null,
 title text not null,
 caption text not null default '',
 scheduled_at timestamptz not null,
 timezone text not null default 'America/New_York',
 status text not null,
 media_urls jsonb not null default '[]'::jsonb,
 instagram_url text,
 is_draft boolean not null default false,
 auto_publish boolean,
 synced_at timestamptz not null default now(),
 unique (brand_key, metricool_post_id),
 unique (brand_key, notion_page_id)
);
alter table public.pp_metricool_post_snapshot enable row level security;
drop policy if exists "Authenticated Pop Peel Studio can read Metricool snapshot" on public.pp_metricool_post_snapshot;
create policy "Authenticated Pop Peel Studio can read Metricool snapshot"
 on public.pp_metricool_post_snapshot for select to authenticated using (brand_key = 'pop_and_peel');
revoke all on public.pp_metricool_post_snapshot from anon, authenticated;
grant select on public.pp_metricool_post_snapshot to authenticated;
