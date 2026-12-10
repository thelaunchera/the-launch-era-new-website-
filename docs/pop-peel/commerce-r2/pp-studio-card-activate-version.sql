BEGIN;
CREATE OR REPLACE FUNCTION public.pp_studio_card_activate_version(
 p_subject uuid, p_design_id text, p_language text,
 p_expected_active integer, p_target integer, p_verified_sha256 text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO pg_catalog, pg_temp
AS $function$
DECLARE
 artwork public.shop_vintage_card_artwork%ROWTYPE;
 candidate public.pp_card_artwork_versions%ROWTYPE;
 active_version integer;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
 END IF;
 IF p_design_id IS NULL OR length(p_design_id) > 96
    OR p_design_id !~ '^vintage-new-[a-z0-9]+(-[a-z0-9]+)*$'
    OR p_language IS NULL OR p_language NOT IN ('en','es')
    OR p_expected_active IS NULL OR p_expected_active < 1
    OR p_target IS NULL OR p_target <= p_expected_active
    OR p_verified_sha256 IS NULL OR p_verified_sha256 !~ '^[a-f0-9]{64}$' THEN
  RAISE EXCEPTION 'Invalid activation request' USING ERRCODE = '22023';
 END IF;

 PERFORM pg_advisory_xact_lock(hashtextextended('pp-card:' || p_design_id,0));
 SELECT * INTO artwork FROM public.shop_vintage_card_artwork
 WHERE design_id = p_design_id AND language = p_language FOR UPDATE;
 IF NOT FOUND THEN
  RAISE EXCEPTION 'Artwork slot missing' USING ERRCODE = '23514';
 END IF;
 SELECT version_no INTO active_version FROM public.pp_card_artwork_versions
 WHERE design_id = p_design_id AND language = p_language
   AND object_path = artwork.object_path AND sha256 = artwork.verified_sha256
   AND size_bytes = artwork.expected_bytes;
 IF active_version IS DISTINCT FROM p_expected_active THEN
  RAISE EXCEPTION 'Active version changed' USING ERRCODE = '23505';
 END IF;

 SELECT v.* INTO candidate
 FROM public.pp_card_artwork_versions v
 JOIN public.pop_peel_r2_objects l USING (bucket_id, object_path)
 WHERE v.design_id = p_design_id AND v.language = p_language
   AND v.version_no = p_target AND v.sha256 = p_verified_sha256
   AND l.status = 'verified' AND l.verified_at IS NOT NULL
   AND l.r2_key = v.r2_key AND l.sha256 = v.sha256
   AND l.source_bytes = v.size_bytes AND l.mime_type = v.mime_type
 FOR SHARE OF l;
 IF NOT FOUND THEN
  RAISE EXCEPTION 'Verified target version missing' USING ERRCODE = '23514';
 END IF;
 IF EXISTS (
  SELECT 1 FROM public.shop_order_cards c
  LEFT JOIN public.pp_card_order_artwork_versions m
   ON m.order_id = c.order_id AND m.card_key = c.card_key
   AND m.design_id = c.design_id AND m.language = c.language
  WHERE c.design_id = p_design_id AND c.language = p_language AND m.version_no IS NULL
 ) THEN
  RAISE EXCEPTION 'Historical order version missing' USING ERRCODE = '23514';
 END IF;

 UPDATE public.shop_vintage_card_artwork
 SET object_path = candidate.object_path, expected_bytes = candidate.size_bytes,
     verified_sha256 = candidate.sha256, verified_at = candidate.verified_at
 WHERE design_id = p_design_id AND language = p_language;
 RETURN jsonb_build_object('design_id', p_design_id, 'language', p_language,
   'previous_version', active_version, 'active_version', candidate.version_no);
END;
$function$;
REVOKE ALL ON FUNCTION public.pp_studio_card_activate_version(uuid,text,text,integer,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_card_activate_version(uuid,text,text,integer,integer,text) TO pp_worker;
COMMIT;
