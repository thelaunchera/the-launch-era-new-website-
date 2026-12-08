-- Reuse existing card-gift intents and retain checkout consent/attribution.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_stage_live_auto_gifts(p_request uuid,p_gifts jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
BEGIN
 IF p_request IS NULL OR jsonb_typeof(p_gifts) IS DISTINCT FROM 'array' OR jsonb_array_length(p_gifts)>25 THEN RETURN false; END IF;
 RETURN public.shop_stage_auto_gift(p_request,p_gifts);
END;
$$;
REVOKE ALL ON FUNCTION public.pp_stage_live_auto_gifts(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_stage_live_auto_gifts(uuid,jsonb) TO pp_worker;

CREATE OR REPLACE FUNCTION public.pp_set_live_checkout_context(p_order uuid,p_request uuid,p_locale text,p_consent boolean,p_analytics jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE v jsonb:=coalesce(p_analytics,'{}'::jsonb);
BEGIN
 IF p_order IS NULL OR p_request IS NULL OR p_locale NOT IN ('en','es') OR p_consent IS NULL
    OR jsonb_typeof(v) IS DISTINCT FROM 'object' OR octet_length(v::text)>4096 THEN RETURN false; END IF;
 UPDATE public.shop_checkout_attempts a
 SET delivery_locale=p_locale,marketing_consent=p_consent,
     marketing_consent_at=CASE WHEN p_consent THEN coalesce(a.marketing_consent_at,now()) ELSE NULL END,
     analytics_visitor_id=CASE WHEN v->>'visitor_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN (v->>'visitor_id')::uuid ELSE NULL END,
     analytics_session_id=CASE WHEN v->>'session_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' THEN (v->>'session_id')::uuid ELSE NULL END,
     analytics_traffic_class=CASE WHEN v->>'traffic_class' IN ('internal','external','bot','human') THEN v->>'traffic_class' ELSE NULL END,
     analytics_utm_source=left(nullif(v->>'utm_source',''),160),
     analytics_utm_medium=left(nullif(v->>'utm_medium',''),160),
     analytics_utm_campaign=left(nullif(v->>'utm_campaign',''),160),
     analytics_referrer_host=left(nullif(v->>'referrer_host',''),160),
     analytics_device_category=left(nullif(v->>'device_category',''),40),
     analytics_language=CASE WHEN v->>'language' IN ('en','es') THEN v->>'language' ELSE p_locale END
 FROM public.orders o
 WHERE o.id=p_order AND a.order_id=o.id AND a.checkout_request_id=p_request
   AND o.is_test=false AND o.status='pending' AND a.payment_confirmed_at IS NULL AND a.stripe_session_id IS NULL;
 RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.pp_set_live_checkout_context(uuid,uuid,text,boolean,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_set_live_checkout_context(uuid,uuid,text,boolean,jsonb) TO pp_worker;
COMMIT;
