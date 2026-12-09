-- Pop & Peel LIVE: server-authoritative quote, atomic order classification, no direct table grants.
-- Apply only to production after review; TEST uses its separate Neon branch.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_prepare_live_checkout(
 p_request uuid,p_singles text[],p_packs text[],p_cards jsonb,p_planners text[],
 p_expected_total integer,p_games text[],p_promo_code text,p_wedding boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE q jsonb; oid uuid; a public.shop_checkout_attempts%ROWTYPE; o public.orders%ROWTYPE;
BEGIN
 IF p_request IS NULL OR p_wedding IS NULL OR p_expected_total IS NULL OR p_expected_total < 89 OR p_expected_total > 100000 THEN
   RAISE EXCEPTION 'Invalid live checkout';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text, 0));
 IF EXISTS (SELECT 1 FROM public.shop_checkout_attempts WHERE checkout_request_id = p_request) THEN
   RAISE EXCEPTION 'Request already used';
 END IF;
 IF p_wedding THEN
   IF cardinality(coalesce(p_games, ARRAY[]::text[])) > 0 THEN RAISE EXCEPTION 'Invalid wedding selection'; END IF;
   q := public.shop_prepare_wedding_bundle_checkout(p_request,p_singles,p_packs,p_cards,p_planners,p_expected_total,p_promo_code);
 ELSE
   q := public.shop_prepare_mixed_checkout(p_request,p_singles,p_packs,p_cards,p_planners,p_expected_total,p_games,p_promo_code);
 END IF;
 oid := (q->>'order_id')::uuid;
 SELECT * INTO o FROM public.orders WHERE id=oid FOR UPDATE;
 SELECT * INTO a FROM public.shop_checkout_attempts WHERE order_id=oid FOR UPDATE;
 IF o.id IS NULL OR a.order_id IS NULL OR a.checkout_request_id IS DISTINCT FROM p_request
   OR o.is_test IS DISTINCT FROM false OR o.status IS DISTINCT FROM 'pending'
   OR o.stripe_checkout_session_id IS NOT NULL OR a.stripe_session_id IS NOT NULL
   OR o.total_cents IS DISTINCT FROM a.expected_total_cents
   OR o.total_cents IS DISTINCT FROM (q->>'total')::integer
   OR o.total_cents < 89 OR o.total_cents > 100000
   OR lower(o.currency) IS DISTINCT FROM 'usd' OR lower(a.currency) IS DISTINCT FROM 'usd'
 THEN RAISE EXCEPTION 'Live checkout integrity mismatch'; END IF;
 RETURN q;
END;
$$;
REVOKE ALL ON FUNCTION public.pp_prepare_live_checkout(uuid,text[],text[],jsonb,text[],integer,text[],text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_prepare_live_checkout(uuid,text[],text[],jsonb,text[],integer,text[],text,boolean) TO pp_worker;
COMMIT;
