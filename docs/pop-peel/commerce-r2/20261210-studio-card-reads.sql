CREATE OR REPLACE FUNCTION public.pp_studio_card_catalog_read(p_subject uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY c.created_at DESC,c.design_id) FROM (SELECT design_id,title_en,title_es,category,collection,status,created_at FROM public.shop_card_design_catalog ORDER BY created_at DESC,design_id LIMIT 501) c),'[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.pp_studio_card_artwork_read(p_subject uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.design_id,a.language) FROM (SELECT design_id,language,expected_bytes,CASE WHEN lower(object_path) LIKE '%.png' THEN 'png' ELSE 'jpg' END AS file_format,verified_at FROM public.shop_vintage_card_artwork ORDER BY design_id,language LIMIT 501) a),'[]'::jsonb);
END $function$;

REVOKE ALL ON FUNCTION public.pp_studio_card_catalog_read(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_card_artwork_read(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_card_catalog_read(uuid) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_card_artwork_read(uuid) TO pp_worker;
