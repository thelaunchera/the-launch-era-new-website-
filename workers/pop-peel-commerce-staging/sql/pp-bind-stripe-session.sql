-- Pop & Peel Neon only. No direct table grants or payment confirmation.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_bind_stripe_session(p_order uuid,p_request uuid,p_session text,p_total integer,p_currency text,p_live boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE o public.orders%ROWTYPE; a public.shop_checkout_attempts%ROWTYPE;
BEGIN
 IF p_order IS NULL OR p_request IS NULL OR p_live IS NULL OR p_total IS NULL OR p_total < 1 OR p_currency IS DISTINCT FROM 'usd' OR p_session IS NULL OR length(p_session)>255 OR p_session !~ (CASE WHEN p_live THEN '^cs_live_[A-Za-z0-9]+$' ELSE '^cs_test_[A-Za-z0-9]+$' END) THEN RETURN false; END IF;
 SELECT * INTO o FROM public.orders WHERE id=p_order FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 SELECT * INTO a FROM public.shop_checkout_attempts WHERE order_id=p_order FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF a.checkout_request_id IS DISTINCT FROM p_request OR o.is_test IS DISTINCT FROM NOT p_live OR o.total_cents IS DISTINCT FROM p_total OR a.expected_total_cents IS DISTINCT FROM p_total OR lower(o.currency) IS DISTINCT FROM p_currency OR lower(a.currency) IS DISTINCT FROM p_currency THEN RETURN false; END IF;
 IF o.stripe_checkout_session_id=p_session AND a.stripe_session_id=p_session THEN RETURN true; END IF;
 IF o.status IS DISTINCT FROM 'pending' OR a.payment_confirmed_at IS NOT NULL OR (o.stripe_checkout_session_id IS NOT NULL AND o.stripe_checkout_session_id<>p_session) OR (a.stripe_session_id IS NOT NULL AND a.stripe_session_id<>p_session) THEN RETURN false; END IF;
 UPDATE public.orders SET stripe_checkout_session_id=p_session WHERE id=p_order;
 UPDATE public.shop_checkout_attempts SET stripe_session_id=p_session WHERE order_id=p_order;
 RETURN true;
EXCEPTION WHEN unique_violation THEN RETURN false;
END;
$$;
REVOKE ALL ON FUNCTION public.pp_bind_stripe_session(uuid,uuid,text,integer,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_bind_stripe_session(uuid,uuid,text,integer,text,boolean) TO pp_worker;
COMMIT;
