BEGIN;
CREATE FUNCTION public.pp_card_physical_audit_page(p_offset integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
 WITH assets AS (
 SELECT CASE WHEN o.object_path LIKE 'audio/%' THEN 'audio' ELSE 'photo' END AS kind,
 o.r2_key AS key,o.source_bytes AS bytes,o.mime_type AS mime,o.sha256,o.status='verified' AND o.verified_at IS NOT NULL AS certified
 FROM public.pop_peel_r2_objects o
 WHERE o.bucket_id='pop-peel-card-delivery' AND o.object_path ~ '^(photo|audio)/'
 UNION ALL
 SELECT 'decor',o.r2_key,o.source_bytes,o.mime_type,o.sha256,
 coalesce(c.published AND c.sale_enabled AND c.original_verified AND c.preview_qa='passed' AND o.status='verified' AND o.verified_at IS NOT NULL,false)
 FROM public.shop_card_bonus_catalog b LEFT JOIN public.shop_catalog c ON c.public_id=b.public_id
 LEFT JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-originals' AND o.object_path=c.storage_path
 ), page AS (SELECT * FROM assets ORDER BY kind,key NULLS FIRST OFFSET greatest(0,p_offset) LIMIT 1)
 SELECT jsonb_build_object('total',(SELECT count(*) FROM assets),'items',coalesce((SELECT jsonb_agg(to_jsonb(page)) FROM page),'[]'::jsonb))
 WHERE p_offset BETWEEN 0 AND 10000
$fn$;
REVOKE ALL ON FUNCTION public.pp_card_physical_audit_page(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_card_physical_audit_page(integer) TO pp_worker;
COMMIT;
