-- TEST-only wrapper until separate LIVE role and release gates are certified.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_prepare_test_checkout(p_request uuid,p_singles text[],p_packs text[],p_cards jsonb,p_planners text[],p_expected_total integer,p_games text[],p_promo_code text,p_wedding boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE q jsonb; oid uuid;
BEGIN
 IF p_request IS NULL OR p_wedding IS NULL THEN RAISE EXCEPTION 'Invalid checkout'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 IF EXISTS(SELECT 1 FROM public.shop_checkout_attempts WHERE checkout_request_id=p_request) THEN RAISE EXCEPTION 'Request already used'; END IF;
 IF p_wedding THEN
  IF cardinality(coalesce(p_games,ARRAY[]::text[]))>0 THEN RAISE EXCEPTION 'Invalid wedding selection'; END IF;
  q:=public.shop_prepare_wedding_bundle_checkout(p_request,p_singles,p_packs,p_cards,p_planners,p_expected_total,p_promo_code);
 ELSE
  q:=public.shop_prepare_mixed_checkout(p_request,p_singles,p_packs,p_cards,p_planners,p_expected_total,p_games,p_promo_code);
 END IF;
 oid:=(q->>'order_id')::uuid;
 UPDATE public.orders o SET is_test=true FROM public.shop_checkout_attempts a
 WHERE o.id=oid AND a.order_id=o.id AND a.checkout_request_id=p_request AND o.status='pending' AND o.stripe_checkout_session_id IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Checkout mode not assigned'; END IF;
 IF EXISTS (SELECT 1 FROM public.orders WHERE id=oid AND is_test IS DISTINCT FROM true) THEN RAISE EXCEPTION 'Checkout mode mismatch'; END IF;
 RETURN q;
END;
$$;
REVOKE ALL ON FUNCTION public.pp_prepare_test_checkout(uuid,text[],text[],jsonb,text[],integer,text[],text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_prepare_test_checkout(uuid,text[],text[],jsonb,text[],integer,text[],text,boolean) TO pp_worker;
COMMIT;
