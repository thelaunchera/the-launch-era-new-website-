CREATE OR REPLACE FUNCTION public.pp_studio_bonus_resources_read(p_subject uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.resource_key,r.language),'[]'::jsonb) FROM public.pp_purchase_bonus_resources r);
END
$function$;

CREATE OR REPLACE FUNCTION public.pp_studio_bonus_resource_write(p_subject uuid, p_resource_key text, p_language text, p_expected boolean, p_updated_at text, p_enabled boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE r public.pp_purchase_bonus_resources%ROWTYPE;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_resource_key IS NULL OR p_resource_key !~ '^[a-z0-9][a-z0-9_-]{0,139}$' OR p_language IS NULL OR p_language NOT IN ('en','es') OR p_expected IS NULL OR p_enabled IS NULL OR p_updated_at IS NULL THEN RAISE EXCEPTION 'Invalid bonus request' USING ERRCODE='22023'; END IF;
 SELECT * INTO r FROM public.pp_purchase_bonus_resources WHERE resource_key=p_resource_key AND language=p_language FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Bonus not found' USING ERRCODE='P0002'; END IF;
 IF r.enabled IS DISTINCT FROM p_expected OR r.updated_at IS DISTINCT FROM p_updated_at::timestamptz THEN RAISE EXCEPTION 'Bonus changed; reload' USING ERRCODE='40001'; END IF;
 IF p_enabled AND (r.license_owner_confirmed IS DISTINCT FROM true OR r.adaptation_reviewed IS DISTINCT FROM true OR r.copy_access_verified IS DISTINCT FROM true OR r.delivery_url IS NULL OR r.delivery_url !~ '^https://(canva[.]link|www[.]canva[.]com|canva[.]com)/' OR r.delivery_url ~ '[[:space:]]') THEN RAISE EXCEPTION 'Bonus not eligible' USING ERRCODE='22023'; END IF;
 IF r.enabled IS DISTINCT FROM p_enabled THEN
  UPDATE public.pp_purchase_bonus_resources SET enabled=p_enabled,updated_at=clock_timestamp() WHERE resource_key=p_resource_key AND language=p_language RETURNING * INTO r;
 END IF;
 RETURN to_jsonb(r);
END
$function$;

REVOKE ALL ON FUNCTION public.pp_studio_bonus_resources_read(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_bonus_resource_write(uuid,text,text,boolean,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_bonus_resources_read(uuid) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_bonus_resource_write(uuid,text,text,boolean,text,boolean) TO pp_worker;
