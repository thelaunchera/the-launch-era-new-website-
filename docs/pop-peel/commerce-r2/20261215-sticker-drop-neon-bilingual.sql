-- Pop & Peel: bilingual immutable drop artwork and owner-only Neon history.
-- Does not activate the cutover, enqueue mail, or modify existing editions.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_prepare_sticker_drop()
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 cfg jsonb; rev timestamptz; latest timestamptz; ids text[]; edition uuid;
begin
 perform pg_advisory_xact_lock(821003126);
 select value into cfg from public.studio_settings where key='pop_peel_sticker_drop_campaign';
 if cfg is null or cfg->>'status' is distinct from 'active' or cfg->'send_enabled' is distinct from 'true'::jsonb then return null; end if;
 -- New bilingual editions require two immutable first-party assets.
 if cfg->'en' ? 'image_url' or cfg->'es' ? 'image_url' then
  if exists(select 1 from unnest(array['en','es']) l where coalesce(cfg->l->>'image_url','') !~ '^https://downloads[.]thelaunchera[.]com/email-visuals/file/[a-f0-9]{64}[.]png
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
 -- Resolve the destination once per edition, not when the editor saves.
 if coalesce(cfg->>'featured_pack_mode','auto')='auto' then
   cfg := (cfg - 'featured_pack') || jsonb_build_object('featured_pack', (select slug from public.shop_packs where published and sale_enabled and published_at between now()-interval '7 days' and now() order by published_at desc,slug limit 1));
 elsif not exists(select 1 from public.shop_packs where slug=cfg->>'featured_pack' and published and sale_enabled) then
   cfg := cfg - 'featured_pack';
 end if;
 insert into public.pp_sticker_drop_editions(template_revision,template,public_ids) values(rev,cfg,ids) returning id into edition;
 insert into public.pp_sticker_drop_deliveries(edition_id,subscriber_id,email_key)
 select distinct on(lower(trim(s.email))) edition,s.id,lower(trim(s.email))
 from public.shop_subscribers s where s.consent_at is not null and s.unsubscribed_at is null and s.source in ('starter-freebie','creative-freebie','buyer-opt-in')
 and length(trim(s.email))>0 and not exists(select 1 from public.shop_subscribers u where lower(trim(u.email))=lower(trim(s.email)) and u.unsubscribed_at is not null)
 order by lower(trim(s.email)),s.consent_at desc,s.id;
 return edition;
end;
$function$
) then return null; end if;
 elsif coalesce(cfg->>'image_url','') !~ '^https://pop-peel-previews[.]thelaunchera[.]workers[.]dev/marketing/email/[a-f0-9]{64}[.]png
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
 -- Resolve the destination once per edition, not when the editor saves.
 if coalesce(cfg->>'featured_pack_mode','auto')='auto' then
   cfg := (cfg - 'featured_pack') || jsonb_build_object('featured_pack', (select slug from public.shop_packs where published and sale_enabled and published_at between now()-interval '7 days' and now() order by published_at desc,slug limit 1));
 elsif not exists(select 1 from public.shop_packs where slug=cfg->>'featured_pack' and published and sale_enabled) then
   cfg := cfg - 'featured_pack';
 end if;
 insert into public.pp_sticker_drop_editions(template_revision,template,public_ids) values(rev,cfg,ids) returning id into edition;
 insert into public.pp_sticker_drop_deliveries(edition_id,subscriber_id,email_key)
 select distinct on(lower(trim(s.email))) edition,s.id,lower(trim(s.email))
 from public.shop_subscribers s where s.consent_at is not null and s.unsubscribed_at is null and s.source in ('starter-freebie','creative-freebie','buyer-opt-in')
 and length(trim(s.email))>0 and not exists(select 1 from public.shop_subscribers u where lower(trim(u.email))=lower(trim(s.email)) and u.unsubscribed_at is not null)
 order by lower(trim(s.email)),s.consent_at desc,s.id;
 return edition;
end;
$function$
 then return null; end if;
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
 -- Resolve the destination once per edition, not when the editor saves.
 if coalesce(cfg->>'featured_pack_mode','auto')='auto' then
   cfg := (cfg - 'featured_pack') || jsonb_build_object('featured_pack', (select slug from public.shop_packs where published and sale_enabled and published_at between now()-interval '7 days' and now() order by published_at desc,slug limit 1));
 elsif not exists(select 1 from public.shop_packs where slug=cfg->>'featured_pack' and published and sale_enabled) then
   cfg := cfg - 'featured_pack';
 end if;
 insert into public.pp_sticker_drop_editions(template_revision,template,public_ids) values(rev,cfg,ids) returning id into edition;
 insert into public.pp_sticker_drop_deliveries(edition_id,subscriber_id,email_key)
 select distinct on(lower(trim(s.email))) edition,s.id,lower(trim(s.email))
 from public.shop_subscribers s where s.consent_at is not null and s.unsubscribed_at is null and s.source in ('starter-freebie','creative-freebie','buyer-opt-in')
 and length(trim(s.email))>0 and not exists(select 1 from public.shop_subscribers u where lower(trim(u.email))=lower(trim(s.email)) and u.unsubscribed_at is not null)
 order by lower(trim(s.email)),s.consent_at desc,s.id;
 return edition;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.pp_studio_neon_sticker_drop_history(p_subject uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if public.pp_studio_neon_admin_allowed(p_subject) is distinct from true then
  raise exception 'Forbidden' using errcode='42501';
 end if;
 select jsonb_build_object(
  'next_eligible_at', (select greatest((select max(created_at) from public.pp_sticker_drop_editions),(select max(sent_at) from public.pp_sticker_drop_deliveries)) + interval '7 days'),
  'editions', coalesce((select jsonb_agg(to_jsonb(h) order by h.created_at desc) from (
   select e.created_at, e.template->>'featured_pack' as pack_slug,
    (select p.name_en from public.shop_packs p where p.slug=e.template->>'featured_pack') as pack_name,
    e.template->>'image_url' as image_url, cardinality(e.public_ids) as sticker_count,
    count(d.id) as recipients, count(d.id) filter(where d.status='sent') as sent,
    count(d.id) filter(where d.status in ('queued','sending')) as pending,
    count(d.id) filter(where d.status='review') as review,
    count(d.id) filter(where d.status='skipped') as skipped, max(d.sent_at) as last_sent_at
   from (select * from public.pp_sticker_drop_editions order by created_at desc limit 24) e
   left join public.pp_sticker_drop_deliveries d on d.edition_id=e.id
   group by e.id,e.created_at,e.template,e.public_ids
  ) h),'[]'::jsonb)
 ) into result;
 return result;
end;
$function$
;
REVOKE ALL ON FUNCTION public.pp_studio_neon_sticker_drop_history(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_neon_sticker_drop_history(uuid) TO pp_worker;
COMMIT;
