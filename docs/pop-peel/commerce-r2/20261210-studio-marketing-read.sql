CREATE OR REPLACE FUNCTION public.pp_studio_marketing_read(p_subject uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object(
 'counts',jsonb_build_object(
 'fitness_members',(SELECT count(*)::integer FROM public.shop_freebie_members),
 'mini_requests',(SELECT count(*)::integer FROM public.shop_mini_planner_access),
 'mini_confirmed',(SELECT count(*)::integer FROM public.shop_mini_planner_access WHERE confirmed_at IS NOT NULL),
 'creative_products',(SELECT count(DISTINCT product)::integer FROM public.pp_creative_freebie_resources WHERE published AND NOT archived),
 'creative_variants',(SELECT count(*)::integer FROM public.pp_creative_freebie_resources WHERE published AND NOT archived),
 'creative_requests',(SELECT count(*)::integer FROM public.pp_creative_freebie_requests)),
 'total_subscribers',(SELECT count(*)::integer FROM public.shop_subscribers),
 'active_consent',(SELECT count(*)::integer FROM public.shop_subscribers WHERE consent_at IS NOT NULL AND unsubscribed_at IS NULL),
 'subscribers',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.consent_at DESC NULLS LAST,s.email,s.id) FROM (SELECT id,email,language,consent_at,unsubscribed_at,email_verified_at FROM public.shop_subscribers ORDER BY consent_at DESC NULLS LAST,email,id LIMIT 100) s),'[]'::jsonb));
END
$function$;

CREATE OR REPLACE FUNCTION public.pp_studio_subscribers_read(p_subject uuid, p_offset integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_offset IS NULL OR p_offset<0 OR p_offset>1000000 THEN RAISE EXCEPTION 'Invalid page' USING ERRCODE='22023'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY s.consent_at DESC NULLS LAST,s.email,s.id) FROM (SELECT id,email,language,consent_at,unsubscribed_at,email_verified_at FROM public.shop_subscribers ORDER BY consent_at DESC NULLS LAST,email,id LIMIT 100 OFFSET p_offset) s),'[]'::jsonb);
END
$function$;

REVOKE ALL ON FUNCTION public.pp_studio_marketing_read(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_subscribers_read(uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_marketing_read(uuid) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_subscribers_read(uuid,integer) TO pp_worker;
