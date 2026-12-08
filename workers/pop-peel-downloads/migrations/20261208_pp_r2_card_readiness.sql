-- Card delivery readiness must use the verified Cloudflare R2 inventory, not legacy Supabase Storage.
-- The 20 required bilingual assets are checked against immutable byte count and SHA-256 evidence.
CREATE OR REPLACE FUNCTION public.shop_vintage_card_assets_ready()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO pg_catalog, public, pg_temp
AS 'SELECT count(*)=20
 AND count(DISTINCT a.design_id)=10
 AND count(*) FILTER (WHERE a.language=''en'')=10
 AND count(*) FILTER (WHERE a.language=''es'')=10
 AND count(*) FILTER (
   WHERE a.verified_at IS NOT NULL
     AND a.verified_sha256 ~ ''^[0-9a-fA-F]{64}$''
     AND o.bucket_id=''pop-peel-card-delivery''
     AND o.r2_key=''card-delivery/''||a.object_path
     AND o.mime_type IN (''image/jpeg'',''image/png'')
     AND o.source_bytes=a.expected_bytes
     AND o.status=''verified''
     AND o.verified_at IS NOT NULL
     AND o.sha256=a.verified_sha256
 )=20
 FROM public.shop_vintage_card_artwork a
 LEFT JOIN public.pop_peel_r2_objects o
   ON o.bucket_id=''pop-peel-card-delivery''
  AND o.object_path=a.object_path
 WHERE a.design_id IN (
  ''vintage-birthday'',''vintage-love'',''vintage-coffee'',''vintage-thanks'',
  ''vintage-bloom'',''vintage-celebration'',''vintage-merci'',''vintage-mindful'',
  ''vintage-swans'',''vintage-sweet''
 )';

CREATE OR REPLACE FUNCTION public.shop_vintage_card_delivery_ready()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO pg_catalog, public, pg_temp
AS 'SELECT public.shop_vintage_card_assets_ready()';
