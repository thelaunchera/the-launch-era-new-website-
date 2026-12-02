create table if not exists public.shop_card_design_catalog (
  design_id text primary key check (design_id ~ '^vintage-new-[a-z0-9]+(-[a-z0-9]+)*$' and length(design_id)<=96),
  title_en text not null check (length(trim(title_en)) between 2 and 100),
  title_es text not null check (length(trim(title_es)) between 2 and 100),
  category text not null check (category in ('birthday','friendship','thanks','love','encourage','holiday','baby','graduation','wedding','anniversary','housewarming','invitation','royal')),
  collection text not null default 'The Little Things' check (length(trim(collection)) between 2 and 80),
  bg text not null default '#f2e6dd' check (bg ~ '^#[0-9a-fA-F]{6}$'),
  ink text not null default '#754358' check (ink ~ '^#[0-9a-fA-F]{6}$'),
  preview_path_en text,
  preview_path_es text,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.shop_card_design_catalog enable row level security;
revoke all on public.shop_card_design_catalog from anon, authenticated;
grant select on public.shop_card_design_catalog to authenticated;
grant all on public.shop_card_design_catalog to service_role;
drop policy if exists "Studio admins can read Card Club design catalog" on public.shop_card_design_catalog;
create policy "Studio admins can read Card Club design catalog" on public.shop_card_design_catalog for select to authenticated using (exists(select 1 from public.studio_admins a where a.user_id=auth.uid()));
create index if not exists shop_card_design_catalog_status_idx on public.shop_card_design_catalog(status,category);
create or replace function public.shop_card_club_new_ready()
returns jsonb language sql stable set search_path to 'public','storage','pg_temp'
as $function$
with approved(id,lang) as (
 values
 ('vintage-new-love-20261129-01','en'),('vintage-new-love-20261129-02','en'),('vintage-new-love-20261129-03','en'),('vintage-new-love-20261129-04','en'),('vintage-new-love-20261129-05','en'),('vintage-new-love-20261129-06','en'),('vintage-new-love-20261129-07','en'),('vintage-new-love-20261129-08','en'),('vintage-new-love-20261129-09','en'),('vintage-new-love-20261129-10','en'),('vintage-new-love-20261129-11','en'),('vintage-new-love-20261129-12','en'),('vintage-new-love-20261129-13','en'),('vintage-new-love-20261129-14','en'),
 ('vintage-new-baby-miracle-01','en'),('vintage-new-baby-shower-teddy','en'),('vintage-new-birthday-gold-cake','en'),('vintage-new-graduation-navy','es'),('vintage-new-graduation-next-chapter','en'),('vintage-new-thank-you-teacup','en'),('vintage-new-wedding-anniversary-gold','es'),('vintage-new-royal-te-amo','es'),('vintage-new-royal-princess','en'),('vintage-new-royal-king','en'),('vintage-new-royal-queen','en'),('vintage-new-royal-birthday','en'),('vintage-new-royal-make-a-wish','en'),('vintage-new-royal-anniversary','en'),('vintage-new-royal-with-love','en'),('vintage-new-royal-gracias','es'),('vintage-new-royal-con-amor','es'),('vintage-new-royal-muchas-felicidades','es'),('vintage-new-royal-feliz-aniversario','es'),('vintage-new-royal-feliz-cumpleanos','es'),('vintage-new-royal-graduacion-burgundy','es'),('vintage-new-royal-dia-de-las-madres','es'),('vintage-new-invitation-graduation-navy','en'),('vintage-new-invitation-birthday-blush','en'),('vintage-new-invitation-baby-vintage','en'),('vintage-new-graduation-congratulations-gold','en'),('vintage-new-invitation-wedding-lilies','en'),('vintage-new-invitation-baby-pink','en'),('vintage-new-invitation-housewarming-terracotta','en'),('vintage-new-anniversary-romantic-terracotta','en'),('vintage-new-invitation-birthday-floral','en'),('vintage-new-invitation-quinceanera-lavender','en'),('vintage-new-invitation-botanical-terracotta','en'),('vintage-new-invitation-lavender-garden','en'),('vintage-new-invitation-peony-blush','en'),('vintage-new-invitation-spring-wildflowers','en')
),
ready_static as (
 select a.design_id id,a.language lang from public.shop_vintage_card_artwork a
 join approved p on p.id=a.design_id and p.lang=a.language
 join storage.objects o on o.bucket_id='pop-peel-card-delivery' and o.name=a.object_path
 where a.verified_at is not null and a.verified_sha256 ~ '^[a-f0-9]{64}$'
 and a.object_path='vintage/'||a.language||'/'||substring(a.design_id from 9)||case when o.metadata->>'mimetype'='image/png' then '.png' else '.jpg' end
 and o.metadata->>'mimetype' in ('image/jpeg','image/png')
 and a.expected_bytes between 10000 and 20971520 and o.metadata->>'size'=a.expected_bytes::text
 and exists(select 1 from storage.buckets where id='pop-peel-card-delivery' and public=false)
),
ready_dynamic as (
 select a.design_id id,a.language lang from public.shop_vintage_card_artwork a
 join public.shop_card_design_catalog c on c.design_id=a.design_id and c.status='published'
 join storage.objects o on o.bucket_id='pop-peel-card-delivery' and o.name=a.object_path
 where a.verified_at is not null and a.verified_sha256 ~ '^[a-f0-9]{64}$'
 and a.expected_bytes between 10000 and 20971520 and o.metadata->>'size'=a.expected_bytes::text
 and o.metadata->>'mimetype' in ('image/jpeg','image/png')
 and a.object_path='vintage/'||a.language||'/'||substring(a.design_id from 9)||case when o.metadata->>'mimetype'='image/png' then '.png' else '.jpg' end
 and exists(select 1 from storage.buckets where id='pop-peel-card-delivery' and public=false)
 and exists(select 1 from storage.objects p where p.bucket_id='pop-peel-previews' and p.name=case a.language when 'en' then c.preview_path_en else c.preview_path_es end and p.metadata->>'mimetype'='image/jpeg')
 and exists(select 1 from storage.buckets b where b.id='pop-peel-card-delivery' and b.public=false)
 and exists(select 1 from storage.buckets b where b.id='pop-peel-previews' and b.public=false)
)
select coalesce(jsonb_agg(jsonb_build_object('id',id,'lang',lang) order by id,lang),'[]'::jsonb) from (select * from ready_static union select * from ready_dynamic) q;
$function$;
create or replace function public.studio_publish_card_design(p_design_id text)
returns jsonb language plpgsql security definer set search_path=public,storage,pg_temp
as $function$
declare v_count integer;
begin
 if auth.uid() is null or not exists(select 1 from public.studio_admins where user_id=auth.uid()) then raise exception 'Studio admin access required'; end if;
 if p_design_id !~ '^vintage-new-[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Invalid card ID'; end if;
 select count(*) into v_count from public.shop_vintage_card_artwork a join storage.objects o on o.bucket_id='pop-peel-card-delivery' and o.name=a.object_path
 where a.design_id=p_design_id and a.language in ('en','es') and a.verified_at is not null and a.verified_sha256 ~ '^[a-f0-9]{64}$' and a.expected_bytes between 10000 and 20971520 and o.metadata->>'size'=a.expected_bytes::text and o.metadata->>'mimetype' in ('image/jpeg','image/png') and a.object_path='vintage/'||a.language||'/'||substring(a.design_id from 9)||case when o.metadata->>'mimetype'='image/png' then '.png' else '.jpg' end;
 if v_count<>2 then raise exception 'Both language artworks must be verified'; end if;
 if not exists(select 1 from public.shop_card_design_catalog c join storage.objects p on p.bucket_id='pop-peel-previews' and p.name=c.preview_path_en and p.metadata->>'mimetype'='image/jpeg' where c.design_id=p_design_id)
 or not exists(select 1 from public.shop_card_design_catalog c join storage.objects p on p.bucket_id='pop-peel-previews' and p.name=c.preview_path_es and p.metadata->>'mimetype'='image/jpeg' where c.design_id=p_design_id)
 or not exists(select 1 from storage.buckets b where b.id='pop-peel-card-delivery' and b.public=false)
 or not exists(select 1 from storage.buckets b where b.id='pop-peel-previews' and b.public=false) then raise exception 'Both language previews must be present in private buckets'; end if;
 update public.shop_card_design_catalog set status='published',updated_at=now() where design_id=p_design_id;
 if not found then raise exception 'Card not found'; end if;
 return jsonb_build_object('design_id',p_design_id,'status','published');
end;
$function$;
revoke all on function public.studio_publish_card_design(text) from public,anon;
grant execute on function public.studio_publish_card_design(text) to authenticated;
