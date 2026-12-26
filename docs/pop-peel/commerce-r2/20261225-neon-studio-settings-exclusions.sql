CREATE OR REPLACE FUNCTION public.pp_studio_remaining_settings(p_subject uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE result jsonb;
BEGIN
IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
SELECT coalesce(jsonb_agg(jsonb_build_object('key',key,'value',value) ORDER BY key),'[]'::jsonb) INTO result FROM public.studio_settings WHERE key IN ('drive_folders','launch_mode','checkout_enabled','physical_enabled','pop_peel_games_catalog','pop_peel_card_pricing','pop_peel_planner_commerce_draft','pop_peel_planner_checkout_ready','pop_peel_wedding_bundle_asset_verification','pop_peel_wedding_bundle_sales_enabled','pop_peel_integration_verification','pop_peel_storage_audit','pop_peel_instagram_vacation_reply');
RETURN result; END $function$
;
CREATE OR REPLACE FUNCTION public.pp_studio_analytics_exclusion(p_subject uuid, p_visitor uuid, p_exclude boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE actor uuid; actual boolean;
BEGIN
IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
IF p_visitor IS NULL OR p_exclude IS NULL THEN RAISE EXCEPTION 'Invalid input' USING ERRCODE='22023'; END IF;
SELECT u.id INTO STRICT actor FROM neon_auth."user" n JOIN auth.users u ON lower(btrim(n.email))=lower(btrim(u.email)) JOIN public.studio_admins a ON a.user_id=u.id WHERE n.id=p_subject AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until<=now()) AND u.is_anonymous=false;
IF p_exclude THEN INSERT INTO public.analytics_excluded_devices(visitor_id,excluded_by) VALUES(p_visitor,actor) ON CONFLICT(visitor_id) DO NOTHING;
ELSE DELETE FROM public.analytics_excluded_devices WHERE visitor_id=p_visitor; END IF;
SELECT EXISTS(SELECT 1 FROM public.analytics_excluded_devices WHERE visitor_id=p_visitor) INTO actual;
RETURN jsonb_build_object('ok',actual=p_exclude,'excluded',actual,'visitor_id',p_visitor); END $function$
;
REVOKE ALL ON FUNCTION public.pp_studio_remaining_settings(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_analytics_exclusion(uuid,uuid,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_remaining_settings(uuid) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_analytics_exclusion(uuid,uuid,boolean) TO pp_worker;
