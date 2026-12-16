-- Read-only Studio commercial reports; no checkout, delivery or consent mutation.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_studio_commercial_rows(p_subject uuid,p_kind text,p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE result jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_offset IS NULL OR p_offset<0 THEN RAISE EXCEPTION 'invalid page' USING ERRCODE='22023'; END IF;
 CASE p_kind
 WHEN 'orders' THEN SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC,x.id),'[]'::jsonb) INTO result FROM (SELECT id,customer_id,status,currency,total_cents,created_at,is_test FROM public.orders WHERE NOT is_test ORDER BY created_at DESC,id LIMIT 200 OFFSET p_offset) x;
 WHEN 'customers' THEN SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC,x.id),'[]'::jsonb) INTO result FROM (SELECT id,name,email,created_at FROM public.customers ORDER BY created_at DESC,id LIMIT 200 OFFSET p_offset) x;
 WHEN 'shop_checkout_attempts' THEN SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.order_id),'[]'::jsonb) INTO result FROM (SELECT order_id,checkout_request_id,stripe_session_id,checkout_email,payment_confirmed_at,free_confirmed_at,access_revoked_at,analytics_traffic_class,created_at FROM public.shop_checkout_attempts ORDER BY order_id LIMIT 200 OFFSET p_offset) x;
 WHEN 'shop_order_assets' THEN SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.order_id,x.public_id),'[]'::jsonb) INTO result FROM (SELECT order_id,public_id,title,quantity FROM public.shop_order_assets ORDER BY order_id,public_id LIMIT 200 OFFSET p_offset) x;
 WHEN 'shop_delivery_jobs' THEN SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.order_id),'[]'::jsonb) INTO result FROM (SELECT order_id,status,attempts,sent_at,provider_message_id,last_attempt_at FROM public.shop_delivery_jobs ORDER BY order_id LIMIT 200 OFFSET p_offset) x;
 WHEN 'shop_email_jobs' THEN SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC,x.id),'[]'::jsonb) INTO result FROM (SELECT id,subscriber_id,step,due_at,status,provider_id,reason,created_at,sent_at FROM public.shop_email_jobs ORDER BY created_at DESC,id LIMIT 200 OFFSET p_offset) x;
 ELSE RAISE EXCEPTION 'invalid kind' USING ERRCODE='22023';
 END CASE;
 RETURN result;
END $fn$;
CREATE OR REPLACE FUNCTION public.pp_studio_recovery_eligible(p_subject uuid,p_order uuid,p_email text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN EXISTS(SELECT 1 FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id JOIN public.shop_subscribers s ON lower(trim(s.email))=lower(trim(a.checkout_email)) WHERE o.id=p_order AND lower(trim(a.checkout_email))=lower(trim(p_email)) AND NOT o.is_test AND o.status='pending' AND o.created_at<=now()-interval '24 hours' AND a.payment_confirmed_at IS NULL AND a.free_confirmed_at IS NULL AND a.access_revoked_at IS NULL AND a.stripe_session_id IS NOT NULL AND s.consent_at IS NOT NULL AND s.email_verified_at IS NOT NULL AND s.unsubscribed_at IS NULL);
END $fn$;
REVOKE ALL ON FUNCTION public.pp_studio_commercial_rows(uuid,text,integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_recovery_eligible(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_commercial_rows(uuid,text,integer) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_recovery_eligible(uuid,uuid,text) TO pp_worker;
COMMIT;
