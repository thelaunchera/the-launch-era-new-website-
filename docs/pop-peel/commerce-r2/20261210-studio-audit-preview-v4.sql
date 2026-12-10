-- Follow-up: prefer v5; fall back to the existing verified public v4 receipt only when v5 has no ledger row. Never hide a broken v5 receipt.
-- Adapt the existing commercial R2 audit to the Studio's original legacy-preview scope.
-- Owner-only, read-only, bounded to five catalog designs per page.
CREATE OR REPLACE FUNCTION public.pp_studio_r2_audit_page(p_subject uuid,p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO pg_catalog,public,pg_temp
AS $function$
DECLARE n integer; revision text; items jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_offset IS NULL OR p_offset<0 OR p_offset>100000 OR p_offset%5<>0 THEN RAISE EXCEPTION 'Invalid offset' USING ERRCODE='22023'; END IF;
 SELECT count(*)::int,md5(coalesce(jsonb_agg(jsonb_build_array(c.public_id,c.storage_path) ORDER BY c.public_id)::text,'[]'))
 INTO n,revision FROM public.shop_catalog c WHERE c.published AND c.sale_enabled AND c.preview_path IS NULL AND c.preview_chunk IS NOT NULL;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.public_id,'kind',a.kind,'path',a.path,'receipt',
  CASE WHEN r.object_path IS NOT NULL THEN jsonb_build_object('key',r.r2_key,'sha256',r.sha256,'size',r.source_bytes,'mime',r.mime_type,'verified',r.status='verified' AND r.verified_at IS NOT NULL) END) ORDER BY c.public_id,a.kind),'[]'::jsonb)
 INTO items FROM (SELECT public_id,storage_path FROM public.shop_catalog WHERE published AND sale_enabled AND preview_path IS NULL AND preview_chunk IS NOT NULL ORDER BY public_id LIMIT 5 OFFSET p_offset) c
 CROSS JOIN LATERAL (VALUES ('original','pop-peel-originals',c.storage_path),('preview','pop-peel-previews',CASE WHEN NOT EXISTS (SELECT 1 FROM public.pop_peel_r2_objects v5 WHERE v5.bucket_id='pop-peel-previews' AND v5.object_path='v5/thumb/'||c.public_id||'.jpg') AND EXISTS (SELECT 1 FROM public.pop_peel_r2_objects v4 WHERE v4.bucket_id='pop-peel-previews' AND v4.object_path='v4/thumb/'||c.public_id||'.jpg' AND v4.status='verified' AND v4.verified_at IS NOT NULL) THEN 'v4/thumb/'||c.public_id||'.jpg' ELSE 'v5/thumb/'||c.public_id||'.jpg' END)) a(kind,bucket,path)
 LEFT JOIN public.pop_peel_r2_objects r ON r.bucket_id=a.bucket AND r.object_path=a.path;
 RETURN jsonb_build_object('total',n,'revision',revision,'items',items);
END
$function$;
REVOKE ALL ON FUNCTION public.pp_studio_r2_audit_page(uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_r2_audit_page(uuid,integer) TO pp_worker;
