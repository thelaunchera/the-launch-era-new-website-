-- Operational Studio documents only. Marketing and commercial activation use their existing APIs.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_studio_ops_setting_read(p_subject uuid,p_key text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE v jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_key IS NULL OR p_key NOT IN ('pop_peel_instagram_calendar','pop_peel_content_progress','pop_peel_product_roadmap','pop_peel_expenses','pop_peel_discount_plans','pop_peel_recovery_history','pop_peel_operations_snapshot') THEN RAISE EXCEPTION 'invalid key' USING ERRCODE='22023'; END IF;
 SELECT value INTO v FROM public.studio_settings WHERE key=p_key;
 RETURN v;
END $fn$;
CREATE OR REPLACE FUNCTION public.pp_studio_ops_setting_write(p_subject uuid,p_key text,p_expected jsonb,p_value jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE v jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_key IS NULL OR p_key NOT IN ('pop_peel_content_progress','pop_peel_expenses','pop_peel_discount_plans','pop_peel_recovery_history') OR p_value IS NULL OR octet_length(p_value::text)>200000 OR (p_key='pop_peel_content_progress' AND jsonb_typeof(p_value) IS DISTINCT FROM 'object') OR (p_key<>'pop_peel_content_progress' AND jsonb_typeof(p_value) IS DISTINCT FROM 'array') THEN RAISE EXCEPTION 'invalid setting' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_key,0));
 SELECT value INTO v FROM public.studio_settings WHERE key=p_key FOR UPDATE;
 IF v IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'setting changed' USING ERRCODE='40001'; END IF;
 INSERT INTO public.studio_settings(key,value) VALUES(p_key,p_value) ON CONFLICT(key) DO UPDATE SET value=excluded.value;
 RETURN p_value;
END $fn$;
REVOKE ALL ON FUNCTION public.pp_studio_ops_setting_read(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_ops_setting_write(uuid,text,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_ops_setting_read(uuid,text) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_ops_setting_write(uuid,text,jsonb,jsonb) TO pp_worker;
COMMIT;
