BEGIN;
ALTER TABLE public.pp_inquiry_delivery_attempts ADD COLUMN IF NOT EXISTS delivery_event text CHECK (delivery_event IN ('sent','delivered','opened','clicked','bounced','failed','complained','delivery_delayed')), ADD COLUMN IF NOT EXISTS delivery_checked_at timestamptz;
CREATE OR REPLACE FUNCTION public.pp_inquiry_delivery_history(p_actor uuid,p_inquiry uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,public,pg_temp AS $$
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_actor) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC),'[]'::jsonb) FROM (SELECT id,mode,state,provider_id,delivery_event,delivery_checked_at,created_at FROM public.pp_inquiry_delivery_attempts WHERE inquiry_id=p_inquiry ORDER BY created_at DESC LIMIT 20) x);
END $$;
CREATE OR REPLACE FUNCTION public.pp_inquiry_delivery_record_event(p_actor uuid,p_attempt uuid,p_event text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,public,pg_temp AS $$
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_actor) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_event IS NULL OR p_event NOT IN ('sent','delivered','opened','clicked','bounced','failed','complained','delivery_delayed') THEN RETURN false; END IF;
 UPDATE public.pp_inquiry_delivery_attempts SET delivery_event=p_event,delivery_checked_at=clock_timestamp() WHERE id=p_attempt AND state='accepted' AND provider_id IS NOT NULL AND (delivery_event IS NULL OR delivery_event NOT IN ('opened','clicked','delivered','bounced','failed','complained') OR p_event NOT IN ('sent','delivery_delayed'));
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.pp_inquiry_delivery_history(uuid,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_inquiry_delivery_record_event(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_inquiry_delivery_history(uuid,uuid) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_inquiry_delivery_record_event(uuid,uuid,text) TO pp_worker;
COMMIT;
