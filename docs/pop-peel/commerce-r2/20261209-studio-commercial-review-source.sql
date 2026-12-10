-- Trusted review source; only minimal verified R2 metadata, no direct table access.
CREATE OR REPLACE FUNCTION public.pp_studio_commercial_review_source(p_subject uuid,p_public_id text,p_previous text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path=pg_catalog,public AS $fn$
DECLARE v_result jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_public_id IS NULL OR p_public_id !~ '^[a-z0-9][a-z0-9_-]{0,139}$' OR p_previous IS NULL OR p_previous NOT IN ('pending','qualified','archived') THEN RAISE EXCEPTION 'invalid_review' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.shop_catalog c WHERE c.public_id=p_public_id AND c.review_state=p_previous) THEN RAISE EXCEPTION 'review_changed_refresh' USING ERRCODE='23505'; END IF;
 SELECT jsonb_build_object('public_id',c.public_id,'r2_key',r.r2_key,'sha256',r.sha256,'size',r.source_bytes) INTO v_result
 FROM public.shop_catalog c JOIN public.stickers s ON s.id=c.sticker_id AND s.storage_path=c.storage_path JOIN public.shop_categories k ON k.slug=c.category JOIN public.pop_peel_r2_objects r ON r.bucket_id='pop-peel-originals' AND r.object_path=c.storage_path
 WHERE c.public_id=p_public_id AND c.review_state=p_previous AND s.status<>'archived' AND c.storage_path ~ '^(catalog/[a-zA-Z0-9_-]+|recovered-lab/[a-f0-9]{64})[.]png$' AND r.r2_key='originals/'||c.storage_path AND r.status='verified' AND r.sha256 ~ '^[a-f0-9]{64}$' AND r.source_bytes BETWEEN 33 AND 41943040 AND r.verified_at IS NOT NULL;
 IF v_result IS NULL THEN RAISE EXCEPTION 'original_unverified' USING ERRCODE='22023'; END IF;
 RETURN v_result;
END
$fn$;
REVOKE ALL ON FUNCTION public.pp_studio_commercial_review_source(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_commercial_review_source(uuid,text,text) TO pp_worker;
