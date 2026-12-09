-- Called ONLY after Cloudflare verifies Stripe's raw-body HMAC signature, mode and paid session.
-- Reuses the existing verified delivery token, purchase email, job locks and Resend state.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_confirm_verified_live_checkout(
 p_event text,p_order uuid,p_session text,p_intent text,p_amount integer,p_currency text,p_email text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, extensions, pop_peel_private, pg_temp AS $$
DECLARE o public.orders%ROWTYPE; a public.shop_checkout_attempts%ROWTYPE;
  result jsonb; msg text; recipient text; locale text; status_text text;
BEGIN
 IF p_event IS NULL OR p_event !~ '^evt_[A-Za-z0-9]+$'
   OR p_session IS NULL OR p_session !~ '^cs_live_[A-Za-z0-9]+$'
   OR p_intent IS NULL OR p_intent !~ '^pi_[A-Za-z0-9]+$'
   OR p_amount IS NULL OR p_amount < 89 OR p_currency IS DISTINCT FROM 'usd'
   OR p_email IS NULL OR length(p_email)>254
 THEN RAISE EXCEPTION 'Invalid verified live event'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=p_order FOR UPDATE;
 SELECT * INTO a FROM public.shop_checkout_attempts WHERE order_id=p_order FOR UPDATE;
 IF o.id IS NULL OR a.order_id IS NULL OR o.is_test IS DISTINCT FROM false
   OR o.total_cents IS DISTINCT FROM p_amount OR a.expected_total_cents IS DISTINCT FROM p_amount
   OR lower(o.currency) IS DISTINCT FROM 'usd' OR lower(a.currency) IS DISTINCT FROM 'usd'
   OR o.stripe_checkout_session_id IS DISTINCT FROM p_session
   OR a.stripe_session_id IS DISTINCT FROM p_session OR a.access_revoked_at IS NOT NULL
 THEN RAISE EXCEPTION 'Live payment/order mismatch'; END IF;
 result := public.shop_make_confirm_payment(p_event,p_order,p_session,p_intent,p_amount,p_currency,p_email);
 IF coalesce((result->>'send')::boolean,false) THEN
   SELECT d.checkout_email,d.delivery_locale,d.email_payload INTO recipient,locale,msg
   FROM public.pp_verified_order_delivery_email(p_order,p_email,result->>'access_token') d;
   IF msg IS NULL OR recipient IS NULL THEN RAISE EXCEPTION 'Delivery email unavailable'; END IF;
   RETURN jsonb_build_object('order_id',p_order,'paid',true,'send',true,
     'email',recipient,'locale',locale,'html',msg);
 END IF;
 SELECT status INTO status_text FROM public.shop_delivery_jobs WHERE order_id=p_order;
 RETURN jsonb_build_object('order_id',p_order,'paid',true,'send',false,'delivery_status',coalesce(status_text,'pending'));
END;
$$;
REVOKE ALL ON FUNCTION public.pp_confirm_verified_live_checkout(text,uuid,text,text,integer,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_confirm_verified_live_checkout(text,uuid,text,text,integer,text,text) TO pp_worker;

CREATE OR REPLACE FUNCTION public.pp_finish_verified_live_delivery(p_order uuid,p_message text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
 IF p_order IS NULL OR p_message IS NULL OR p_message !~ '^[A-Za-z0-9_-]{8,128}$' THEN RETURN false; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.orders WHERE id=p_order AND is_test=false AND status IN ('paid','fulfilled')) THEN RETURN false; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.shop_delivery_jobs WHERE order_id=p_order AND status IN ('processing','sent')) THEN RETURN false; END IF;
 IF EXISTS (SELECT 1 FROM public.shop_delivery_jobs WHERE order_id=p_order AND status='sent') THEN
   RETURN EXISTS(SELECT 1 FROM public.shop_delivery_jobs WHERE order_id=p_order AND provider_message_id=p_message);
 END IF;
 PERFORM public.shop_finish_delivery(p_order,p_message);
 RETURN EXISTS (SELECT 1 FROM public.shop_delivery_jobs WHERE order_id=p_order AND status='sent' AND provider_message_id=p_message);
END;
$$;
REVOKE ALL ON FUNCTION public.pp_finish_verified_live_delivery(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_finish_verified_live_delivery(uuid,text) TO pp_worker;
COMMIT;
