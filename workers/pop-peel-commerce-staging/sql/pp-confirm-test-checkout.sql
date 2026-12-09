-- TEST only: no customer creation, access token, delivery job or email.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_confirm_verified_test_checkout(p_event text,p_order uuid,p_session text,p_intent text,p_amount integer,p_currency text,p_email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE o public.orders%ROWTYPE; a public.shop_checkout_attempts%ROWTYPE; existing uuid;
BEGIN
 IF p_event IS NULL OR p_event !~ '^evt_[A-Za-z0-9]+$' OR p_session IS NULL OR p_session !~ '^cs_test_[A-Za-z0-9]+$' OR p_intent IS NULL OR p_intent !~ '^pi_[A-Za-z0-9]+$' OR p_currency IS DISTINCT FROM 'usd' OR p_amount IS NULL OR p_amount<89 OR p_email IS NULL OR length(p_email)>254 THEN RAISE EXCEPTION 'Invalid test event'; END IF;
 SELECT * INTO o FROM public.orders WHERE id=p_order FOR UPDATE;
 SELECT * INTO a FROM public.shop_checkout_attempts WHERE order_id=p_order FOR UPDATE;
 IF o.id IS NULL OR a.order_id IS NULL OR o.is_test IS DISTINCT FROM true OR o.total_cents IS DISTINCT FROM p_amount OR a.expected_total_cents IS DISTINCT FROM p_amount OR o.currency IS DISTINCT FROM 'usd' OR a.currency IS DISTINCT FROM 'usd' OR o.stripe_checkout_session_id IS DISTINCT FROM p_session OR a.stripe_session_id IS DISTINCT FROM p_session OR a.access_revoked_at IS NOT NULL OR o.status NOT IN ('pending','paid') THEN RAISE EXCEPTION 'Test payment mismatch'; END IF;
 IF a.payment_confirmed_at IS NOT NULL AND (o.stripe_payment_intent_id IS DISTINCT FROM p_intent OR a.checkout_email IS DISTINCT FROM p_email) THEN RAISE EXCEPTION 'Test identity mismatch'; END IF;
 INSERT INTO public.shop_stripe_events(event_id,order_id) VALUES(p_event,p_order) ON CONFLICT DO NOTHING;
 SELECT order_id INTO existing FROM public.shop_stripe_events WHERE event_id=p_event;
 IF existing IS DISTINCT FROM p_order THEN RAISE EXCEPTION 'Event already bound'; END IF;
 UPDATE public.orders SET status='paid',stripe_payment_intent_id=p_intent WHERE id=p_order AND status='pending';
 UPDATE public.shop_checkout_attempts SET payment_confirmed_at=now(),checkout_email=p_email WHERE order_id=p_order AND payment_confirmed_at IS NULL;
 RETURN jsonb_build_object('order_id',p_order,'paid',true,'send',false,'delivery_status','test_suppressed');
END $$;;
REVOKE ALL ON FUNCTION public.pp_confirm_verified_test_checkout(text,uuid,text,text,integer,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_confirm_verified_test_checkout(text,uuid,text,text,integer,text,text) TO pp_worker;
COMMIT;
