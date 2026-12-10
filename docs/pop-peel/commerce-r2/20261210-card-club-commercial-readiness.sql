-- Preserve the exact existing approved static list. Use verified immutable R2 receipts instead of Supabase Storage.
CREATE OR REPLACE FUNCTION public.shop_card_club_new_ready()
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO pg_catalog,public,pg_temp
AS $function$
WITH approved(id,lang) AS (VALUES
 ('vintage-new-love-20261129-01','en'),('vintage-new-love-20261129-02','en'),('vintage-new-love-20261129-03','en'),('vintage-new-love-20261129-04','en'),('vintage-new-love-20261129-05','en'),('vintage-new-love-20261129-06','en'),('vintage-new-love-20261129-07','en'),('vintage-new-love-20261129-08','en'),('vintage-new-love-20261129-09','en'),('vintage-new-love-20261129-10','en'),('vintage-new-love-20261129-11','en'),('vintage-new-love-20261129-12','en'),('vintage-new-love-20261129-13','en'),('vintage-new-love-20261129-14','en'),
 ('vintage-new-baby-miracle-01','en'),('vintage-new-baby-shower-teddy','en'),('vintage-new-birthday-gold-cake','en'),('vintage-new-graduation-navy','es'),('vintage-new-graduation-next-chapter','en'),('vintage-new-thank-you-teacup','en'),('vintage-new-wedding-anniversary-gold','es'),('vintage-new-royal-te-amo','es'),('vintage-new-royal-princess','en'),('vintage-new-royal-king','en'),('vintage-new-royal-queen','en'),('vintage-new-royal-birthday','en'),('vintage-new-royal-make-a-wish','en'),('vintage-new-royal-anniversary','en'),('vintage-new-royal-with-love','en'),('vintage-new-royal-gracias','es'),('vintage-new-royal-con-amor','es'),('vintage-new-royal-muchas-felicidades','es'),('vintage-new-royal-feliz-aniversario','es'),('vintage-new-royal-feliz-cumpleanos','es'),('vintage-new-royal-graduacion-burgundy','es'),('vintage-new-royal-dia-de-las-madres','es'),('vintage-new-invitation-graduation-navy','en'),('vintage-new-invitation-birthday-blush','en'),('vintage-new-invitation-baby-vintage','en'),('vintage-new-graduation-congratulations-gold','en'),('vintage-new-invitation-wedding-lilies','en'),('vintage-new-invitation-baby-pink','en'),('vintage-new-invitation-housewarming-terracotta','en'),('vintage-new-anniversary-romantic-terracotta','en'),('vintage-new-invitation-birthday-floral','en'),('vintage-new-invitation-quinceanera-lavender','en'),('vintage-new-invitation-botanical-terracotta','en'),('vintage-new-invitation-lavender-garden','en'),('vintage-new-invitation-peony-blush','en'),('vintage-new-invitation-spring-wildflowers','en')
), verified AS (
 SELECT a.design_id id,a.language lang
 FROM public.shop_vintage_card_artwork a
 JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-card-delivery' AND o.object_path=a.object_path
 JOIN public.pp_card_artwork_versions v ON v.design_id=a.design_id AND v.language=a.language AND v.object_path=a.object_path AND v.sha256=a.verified_sha256 AND v.size_bytes=a.expected_bytes AND v.bucket_id=o.bucket_id AND v.r2_key=o.r2_key AND v.mime_type=o.mime_type
 WHERE a.language IN ('en','es') AND a.verified_at IS NOT NULL AND a.verified_sha256 ~ '^[a-f0-9]{64}$'
 AND a.expected_bytes BETWEEN 10000 AND 20971520 AND o.source_bytes=a.expected_bytes AND o.sha256=a.verified_sha256 AND o.status='verified' AND o.verified_at IS NOT NULL AND v.verified_at IS NOT NULL
 AND o.mime_type IN ('image/jpeg','image/png') AND o.r2_key='card-delivery/'||a.object_path
 AND (a.object_path='vintage/'||a.language||'/'||substring(a.design_id FROM 9)||CASE WHEN o.mime_type='image/png' THEN '.png' ELSE '.jpg' END
 OR a.object_path='vintage/'||a.language||'/'||substring(a.design_id FROM 9)||'/'||o.sha256||CASE WHEN o.mime_type='image/png' THEN '.png' ELSE '.jpg' END)
), dynamic AS (
 SELECT c.design_id id FROM public.shop_card_design_catalog c
 WHERE c.status='published' AND c.design_id ~ '^vintage-new-studio-[a-z0-9]+(-[a-z0-9]+)*$'
 AND (SELECT count(DISTINCT lang) FROM verified v WHERE v.id=c.design_id)=2
 AND (SELECT count(*) FROM (VALUES ('en',c.preview_path_en),('es',c.preview_path_es)) p(lang,path)
 JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-previews' AND o.object_path=p.path
 WHERE o.status='verified' AND o.verified_at IS NOT NULL AND o.sha256 ~ '^[a-f0-9]{64}$' AND o.mime_type='image/jpeg' AND o.source_bytes BETWEEN 10000 AND 1048576
 AND o.r2_key='previews/'||p.path AND p.path='card-catalog/'||c.design_id||'/'||p.lang||'/'||o.sha256||'.jpg')=2
)
SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'lang',lang) ORDER BY id,lang),'[]'::jsonb)
FROM (SELECT v.id,v.lang FROM verified v JOIN approved a ON a.id=v.id AND a.lang=v.lang
 UNION SELECT v.id,v.lang FROM verified v JOIN dynamic d ON d.id=v.id) q;
$function$;

-- Only return already published designs with both languages verified. Never return original keys.
CREATE OR REPLACE FUNCTION public.pp_public_card_club_catalog()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog,public,pg_temp
AS $function$
WITH ready AS (SELECT public.shop_card_club_new_ready() AS items)
SELECT jsonb_build_object('vintage_ready',public.shop_vintage_card_assets_ready(),'new_cards_ready',ready.items,
 'catalog',coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.design_id,'en',c.title_en,'es',c.title_es,'cat',c.category,'collection',c.collection,'bg',c.bg,'ink',c.ink) ORDER BY c.created_at,c.design_id)
 FROM public.shop_card_design_catalog c WHERE c.status='published' AND ready.items @> jsonb_build_array(jsonb_build_object('id',c.design_id,'lang','en'),jsonb_build_object('id',c.design_id,'lang','es'))),'[]'::jsonb))
FROM ready;
$function$;

CREATE OR REPLACE FUNCTION public.pp_public_card_preview_source(p_id text,p_lang text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog,public,pg_temp
AS $function$
SELECT jsonb_build_object('r2_key',o.r2_key,'sha256',o.sha256,'size',o.source_bytes)
FROM public.shop_card_design_catalog c JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-previews' AND o.object_path=CASE p_lang WHEN 'en' THEN c.preview_path_en WHEN 'es' THEN c.preview_path_es END
WHERE c.design_id=p_id AND c.status='published' AND p_lang IN ('en','es')
AND public.shop_card_club_new_ready() @> jsonb_build_array(jsonb_build_object('id',p_id,'lang',p_lang))
AND o.status='verified' AND o.verified_at IS NOT NULL AND o.mime_type='image/jpeg' AND o.source_bytes BETWEEN 10000 AND 1048576 AND o.sha256 ~ '^[a-f0-9]{64}$'
AND o.r2_key='previews/card-catalog/'||p_id||'/'||p_lang||'/'||o.sha256||'.jpg';
$function$;
REVOKE ALL ON FUNCTION public.pp_public_card_club_catalog() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_public_card_preview_source(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_public_card_club_catalog() TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_public_card_preview_source(text,text) TO pp_worker;
