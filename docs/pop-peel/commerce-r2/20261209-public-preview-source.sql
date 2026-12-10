-- Worker-only source lookup; published commercial reference is authoritative, never expose original metadata to clients.
CREATE OR REPLACE FUNCTION public.pp_public_preview_source(p_public_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path=pg_catalog,public AS $fn$
DECLARE result jsonb;
BEGIN
 IF p_public_id IS NULL OR p_public_id !~ '^[a-z0-9][a-z0-9_-]{0,139}$' THEN RETURN NULL; END IF;
 SELECT jsonb_build_object('public_id',c.public_id,'original_key',r.r2_key,'original_size',r.source_bytes,'original_sha256',r.sha256,'legacy_key',v.r2_key,'legacy_size',v.source_bytes,'legacy_sha256',v.sha256,'width',c.preview_width,'height',c.preview_height)
 INTO result
 FROM public.shop_catalog c
 JOIN public.stickers s ON s.id=c.sticker_id AND s.status<>'archived'
 JOIN public.pop_peel_r2_objects r ON r.bucket_id='pop-peel-originals' AND r.object_path=c.storage_path AND r.status='verified' AND r.verified_at IS NOT NULL AND r.r2_key='originals/'||c.storage_path AND r.sha256 ~ '^[a-f0-9]{64}$' AND r.source_bytes BETWEEN 33 AND 41943040
 LEFT JOIN public.pop_peel_r2_objects v ON v.bucket_id='pop-peel-previews' AND v.object_path='v4/thumb/'||c.public_id||'.jpg' AND v.r2_key='previews/'||v.object_path AND v.status='verified' AND v.verified_at IS NOT NULL AND v.sha256 ~ '^[a-f0-9]{64}$' AND v.source_bytes BETWEEN 4 AND 5242880 AND v.mime_type='image/jpeg'
 WHERE c.public_id=p_public_id AND c.published AND c.review_state='qualified' AND c.preview_qa IN ('passed','legacy') AND c.original_verified AND (c.preview_path=c.public_id||'.jpg' OR c.preview_chunk IS NOT NULL) AND c.storage_path ~ '^(catalog/[a-zA-Z0-9_-]+|recovered-lab/[a-f0-9]{64})[.]png$';
 RETURN result;
END
$fn$;
REVOKE ALL ON FUNCTION public.pp_public_preview_source(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_public_preview_source(text) TO pp_worker;
