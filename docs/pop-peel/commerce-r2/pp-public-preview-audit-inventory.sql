BEGIN;
CREATE OR REPLACE FUNCTION public.pp_public_preview_audit_inventory()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO pg_catalog, pg_temp
AS $fn$
WITH verified_originals AS (
 SELECT DISTINCT r.r2_key
 FROM public.pop_peel_r2_objects r
 WHERE r.bucket_id='pop-peel-originals'
   AND r.status='verified'
   AND r.verified_at IS NOT NULL
   AND r.r2_key='originals/'||r.object_path
   AND r.sha256 ~ '^[a-f0-9]{64}$'
   AND r.source_bytes BETWEEN 33 AND 41943040
   AND r.object_path ~ '^(catalog/[a-zA-Z0-9_-]+|recovered-lab/[a-f0-9]{64})[.]png$'
), catalog_classified AS (
 SELECT c.public_id, r.r2_key, (
  c.published
  AND c.review_state='qualified'
  AND c.preview_qa IN ('passed','legacy')
  AND c.original_verified
  AND (c.preview_path=c.public_id||'.jpg' OR c.preview_chunk IS NOT NULL)
  AND c.storage_path ~ '^(catalog/[a-zA-Z0-9_-]+|recovered-lab/[a-f0-9]{64})[.]png$'

  AND EXISTS(SELECT FROM public.stickers s WHERE s.id=c.sticker_id AND s.status<>'archived')
 ) IS TRUE AS authorized
 FROM public.shop_catalog c
 
  JOIN public.pop_peel_r2_objects r
    ON r.bucket_id='pop-peel-originals'
   AND r.object_path=c.storage_path
   AND r.status='verified'
   AND r.verified_at IS NOT NULL
   AND r.r2_key='originals/'||c.storage_path
   AND r.sha256 ~ '^[a-f0-9]{64}$'
   AND r.source_bytes BETWEEN 33 AND 41943040

), public_authorized AS (
 SELECT DISTINCT r2_key FROM catalog_classified WHERE authorized
), private_sample AS (
 SELECT DISTINCT c.public_id FROM catalog_classified c
 WHERE NOT c.authorized AND c.public_id IS NOT NULL
   AND NOT EXISTS (SELECT FROM catalog_classified p WHERE p.authorized AND p.public_id=c.public_id)
 ORDER BY c.public_id LIMIT 10
)
SELECT jsonb_build_object(
 'verified_originals',(SELECT count(*)::int FROM verified_originals),
 'public_authorized',(SELECT count(*)::int FROM public_authorized),
 'private_blocked',(SELECT count(*)::int FROM verified_originals v WHERE NOT EXISTS(SELECT FROM public_authorized p WHERE p.r2_key=v.r2_key)),
 'public_ids',COALESCE((SELECT jsonb_agg(public_id ORDER BY public_id) FROM (SELECT DISTINCT public_id FROM catalog_classified WHERE authorized) p),'[]'::jsonb),
 'private_ids',COALESCE((SELECT jsonb_agg(public_id ORDER BY public_id) FROM private_sample),'[]'::jsonb)
);
$fn$;
REVOKE ALL ON FUNCTION public.pp_public_preview_audit_inventory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_public_preview_audit_inventory() TO pp_worker;
COMMIT;
