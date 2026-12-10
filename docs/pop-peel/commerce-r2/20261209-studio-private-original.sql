CREATE OR REPLACE FUNCTION public.pp_studio_private_original(p_subject uuid,p_path text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path=pg_catalog,public AS $fn$
DECLARE v_result jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_path IS NULL OR length(p_path)>250 OR p_path !~ '^(catalog/[a-zA-Z0-9_-]+|recovered-lab/[a-f0-9]{64})[.]png$' THEN RAISE EXCEPTION 'invalid_path' USING ERRCODE='22023'; END IF;
 SELECT jsonb_build_object('r2_key',r.r2_key,'size',r.source_bytes,'sha256',r.sha256) INTO v_result FROM public.pop_peel_r2_objects r
 WHERE r.bucket_id='pop-peel-originals' AND r.object_path=p_path AND r.r2_key='originals/'||p_path AND r.status='verified' AND r.verified_at IS NOT NULL AND r.sha256 ~ '^[a-f0-9]{64}$' AND r.source_bytes BETWEEN 33 AND 41943040
 AND (EXISTS(SELECT 1 FROM public.stickers s WHERE s.storage_path=p_path) OR EXISTS(SELECT 1 FROM public.shop_catalog c WHERE c.storage_path=p_path));
 RETURN v_result;
END
$fn$;
REVOKE ALL ON FUNCTION public.pp_studio_private_original(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_private_original(uuid,text) TO pp_worker;
