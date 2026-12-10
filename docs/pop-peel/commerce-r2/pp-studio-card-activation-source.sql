BEGIN;
CREATE OR REPLACE FUNCTION public.pp_studio_card_activation_source(
 p_subject uuid, p_design_id text, p_language text, p_target integer
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO pg_catalog, pg_temp
AS $function$
DECLARE receipt jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
 END IF;
 SELECT jsonb_build_object('r2_key',v.r2_key,'size',v.size_bytes,
   'mime_type',v.mime_type,'sha256',v.sha256)
 INTO receipt
 FROM public.pp_card_artwork_versions v
 JOIN public.pop_peel_r2_objects l USING (bucket_id,object_path)
 WHERE v.design_id=p_design_id AND v.language=p_language AND v.version_no=p_target
   AND l.status='verified' AND l.verified_at IS NOT NULL
   AND l.r2_key=v.r2_key AND l.sha256=v.sha256
   AND l.source_bytes=v.size_bytes AND l.mime_type=v.mime_type;
 RETURN receipt;
END;
$function$;
REVOKE ALL ON FUNCTION public.pp_studio_card_activation_source(uuid,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_card_activation_source(uuid,text,text,integer) TO pp_worker;
COMMIT;
