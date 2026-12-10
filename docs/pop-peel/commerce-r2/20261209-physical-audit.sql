BEGIN;
CREATE OR REPLACE FUNCTION public.pp_commercial_r2_audit_page(p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO pg_catalog, pg_temp AS $fn$
DECLARE n integer; items jsonb;
BEGIN
 IF p_offset IS NULL OR p_offset<0 OR p_offset>100000 THEN RAISE EXCEPTION 'Invalid offset'; END IF;
 SELECT count(*) INTO n FROM public.shop_catalog c WHERE c.published AND c.sale_enabled AND c.original_verified;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.public_id),'[]'::jsonb) INTO items FROM (
 SELECT c.public_id,
 CASE WHEN r.status='verified' AND r.verified_at IS NOT NULL THEN r.r2_key END AS r2_key,
 r.source_bytes,r.sha256
 FROM public.shop_catalog c LEFT JOIN public.pop_peel_r2_objects r
 ON r.object_path=c.storage_path AND r.bucket_id='pop-peel-originals'
 WHERE c.published AND c.sale_enabled AND c.original_verified
 ORDER BY c.public_id LIMIT 10 OFFSET p_offset
 ) x;
 RETURN jsonb_build_object('total',n,'items',items);
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_commercial_r2_audit_page(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_commercial_r2_audit_page(integer) TO pp_worker;
-- Independent unpublished scope; existing commercial function remains unchanged.
CREATE OR REPLACE FUNCTION public.pp_commercial_r2_audit_page(p_offset integer, p_scope text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO pg_catalog, pg_temp AS $fn$
DECLARE n integer; items jsonb;
BEGIN
 IF p_scope IS DISTINCT FROM 'unpublished' OR p_offset IS NULL OR p_offset<0 OR p_offset>100000 THEN RAISE EXCEPTION 'Invalid audit scope or offset'; END IF;
 SELECT count(*) INTO n FROM public.shop_catalog c WHERE c.published IS NOT TRUE;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.public_id),'[]'::jsonb) INTO items FROM (
 SELECT c.public_id,r.r2_key,r.source_bytes,r.sha256
 FROM public.shop_catalog c LEFT JOIN LATERAL (
 SELECT CASE WHEN count(*)=1 THEN min(l.r2_key) END AS r2_key,
 CASE WHEN count(*)=1 THEN min(l.source_bytes) END AS source_bytes,
 CASE WHEN count(*)=1 THEN min(l.sha256) END AS sha256
 FROM public.pop_peel_r2_objects l WHERE l.object_path=c.storage_path AND l.bucket_id='pop-peel-originals'
 ) r ON true
 WHERE c.published IS NOT TRUE ORDER BY c.public_id LIMIT 10 OFFSET p_offset
 ) x;
 RETURN jsonb_build_object('total',n,'items',items);
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_commercial_r2_audit_page(integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_commercial_r2_audit_page(integer,text) TO pp_worker;
COMMIT;
