-- Proposed schema; apply only after release QA.
-- Existing sellable catalog is seeded as historical, never queued.
begin;
create table if not exists public.pp_sticker_drop_publications (
 public_id text primary key,
 first_published_at timestamptz not null default clock_timestamp(),
 historical boolean not null default false
);
alter table public.pp_sticker_drop_publications enable row level security;
revoke all on public.pp_sticker_drop_publications from public, anon, authenticated;
grant select, insert on public.pp_sticker_drop_publications to service_role;
lock table public.shop_catalog in share row exclusive mode;
insert into public.pp_sticker_drop_publications(public_id,historical)
 select public_id,true from public.shop_catalog
 where published and sale_enabled and original_verified
 and review_state='qualified' and preview_qa in ('passed','legacy')
 on conflict(public_id) do nothing;
create or replace function public.pp_record_sticker_drop_publication()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.published and new.sale_enabled and new.original_verified
 and new.review_state='qualified' and new.preview_qa in ('passed','legacy') then
 insert into public.pp_sticker_drop_publications(public_id)
 values(new.public_id) on conflict(public_id) do nothing;
 end if;
 return new;
end;
$$;
revoke all on function public.pp_record_sticker_drop_publication() from public, anon, authenticated;
drop trigger if exists pp_record_sticker_drop_publication on public.shop_catalog;
create trigger pp_record_sticker_drop_publication after insert or update of published,sale_enabled,original_verified,review_state,preview_qa on public.shop_catalog
for each row execute function public.pp_record_sticker_drop_publication();

-- Each edition has an immutable template snapshot and one delivery per opted-in address.
create table if not exists public.pp_sticker_drop_editions (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 template_revision timestamptz not null unique,
 template jsonb not null,
 public_ids text[] not null check(cardinality(public_ids)>0)
);
create table if not exists public.pp_sticker_drop_deliveries (
 id uuid primary key default gen_random_uuid(),
 edition_id uuid not null references public.pp_sticker_drop_editions(id),
 subscriber_id uuid not null,
 email_key text not null,
 status text not null default 'queued' check(status in ('queued','sending','sent','skipped','review')),
 provider_id text,
 reason text,
 sent_at timestamptz,
 claimed_at timestamptz,
 unique(edition_id,email_key)
);
alter table public.pp_sticker_drop_editions enable row level security;
alter table public.pp_sticker_drop_deliveries enable row level security;
revoke all on public.pp_sticker_drop_editions, public.pp_sticker_drop_deliveries from public, anon, authenticated;
grant select,insert on public.pp_sticker_drop_editions to service_role;
grant select,insert,update on public.pp_sticker_drop_deliveries to service_role;
create index if not exists pp_drop_delivery_queue on public.pp_sticker_drop_deliveries(status,edition_id);
create or replace function public.pp_prepare_sticker_drop()
returns uuid language plpgsql security invoker set search_path='' as $drop$
declare
 cfg jsonb; rev timestamptz; latest timestamptz; ids text[]; edition uuid;
begin
 perform pg_advisory_xact_lock(821003126);
 select value into cfg from public.studio_settings where key='pop_peel_sticker_drop_campaign';
 if cfg is null or cfg->>'status' is distinct from 'active' or cfg->'send_enabled' is distinct from 'true'::jsonb then return null; end if;
 if coalesce(cfg->>'image_url','') !~ '^https://pop-peel-previews[.]thelaunchera[.]workers[.]dev/marketing/email/[a-f0-9]{64}[.]png$' then return null; end if;
 if exists(select 1 from unnest(array['en','es']) l cross join unnest(array['subject','body','cta']) k where length(trim(coalesce(cfg->l->>k,'')))=0) then return null; end if;
 rev := (cfg->>'updated_at')::timestamptz;
 if rev is null or rev>now() then return null; end if;
 select greatest((select max(created_at) from public.pp_sticker_drop_editions),(select max(sent_at) from public.pp_sticker_drop_deliveries)) into latest;
 if latest is not null and latest>now()-interval '7 days' then return null; end if;
 if exists(select 1 from public.pp_sticker_drop_deliveries where status in ('queued','sending','review')) then return null; end if;
 if exists(select 1 from public.pp_sticker_drop_editions where template_revision>=rev) then return null; end if;
 select array_agg(p.public_id order by p.first_published_at,p.public_id) into ids
 from public.pp_sticker_drop_publications p join public.shop_catalog c using(public_id)
 where not p.historical and p.first_published_at<=rev and c.published and c.sale_enabled and c.original_verified and c.review_state='qualified' and c.preview_qa in ('passed','legacy')
 and not exists(select 1 from public.pp_sticker_drop_editions e where p.public_id=any(e.public_ids));
 if coalesce(cardinality(ids),0)=0 then return null; end if;
 if not exists(select 1 from public.shop_subscribers s where s.consent_at is not null and s.unsubscribed_at is null and s.source in ('starter-freebie','creative-freebie','buyer-opt-in') and length(trim(s.email))>0 and not exists(select 1 from public.shop_subscribers u where lower(trim(u.email))=lower(trim(s.email)) and u.unsubscribed_at is not null)) then return null; end if;
 insert into public.pp_sticker_drop_editions(template_revision,template,public_ids) values(rev,cfg,ids) returning id into edition;
 insert into public.pp_sticker_drop_deliveries(edition_id,subscriber_id,email_key)
 select distinct on(lower(trim(s.email))) edition,s.id,lower(trim(s.email))
 from public.shop_subscribers s where s.consent_at is not null and s.unsubscribed_at is null and s.source in ('starter-freebie','creative-freebie','buyer-opt-in')
 and length(trim(s.email))>0 and not exists(select 1 from public.shop_subscribers u where lower(trim(u.email))=lower(trim(s.email)) and u.unsubscribed_at is not null)
 order by lower(trim(s.email)),s.consent_at desc,s.id;
 return edition;
end;
$drop$;
revoke all on function public.pp_prepare_sticker_drop() from public,anon,authenticated;
grant execute on function public.pp_prepare_sticker_drop() to service_role;

commit;
