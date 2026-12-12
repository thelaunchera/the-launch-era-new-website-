BEGIN;
CREATE OR REPLACE FUNCTION pop_peel_private.pp_planner_test_entitled(p_order uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog, pg_temp AS $$
 SELECT EXISTS (
 SELECT 1 FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 JOIN public.shop_promotion_redemptions r ON r.order_id=o.id
 WHERE o.id=p_order AND o.is_test=false AND o.status='fulfilled'
 AND o.total_cents=0 AND a.expected_total_cents=0 AND a.free_confirmed_at IS NOT NULL
 AND a.payment_confirmed_at IS NULL AND a.access_revoked_at IS NULL
 AND a.promo_code='PLANNERTEST100' AND r.promotion_code='PLANNERTEST100'
 AND r.status='used' AND r.used_at IS NOT NULL AND r.discount_cents=a.discount_cents AND r.discount_cents>0
 AND o.stripe_checkout_session_id IS NULL AND o.stripe_payment_intent_id IS NULL AND a.stripe_session_id IS NULL
 AND EXISTS (SELECT 1 FROM public.shop_order_planners p WHERE p.order_id=o.id)
 AND NOT EXISTS (SELECT 1 FROM public.shop_order_planners p WHERE p.order_id=o.id AND (p.format IS DISTINCT FROM 'full' OR p.edition NOT IN ('everyday','wellness','creative','money') OR NOT EXISTS (SELECT 1 FROM public.pp_planner_order_versions v WHERE v.order_id=p.order_id AND v.edition=p.edition AND v.version='2027.1')))
 AND NOT EXISTS (SELECT 1 FROM public.shop_order_assets s WHERE s.order_id=o.id)
 AND NOT EXISTS (SELECT 1 FROM public.shop_order_cards c WHERE c.order_id=o.id)
 AND NOT EXISTS (SELECT 1 FROM public.shop_order_games g WHERE g.order_id=o.id)
 );
$$;
REVOKE ALL ON FUNCTION pop_peel_private.pp_planner_test_entitled(uuid) FROM PUBLIC;
CREATE OR REPLACE FUNCTION public.pp_planner_engine_authorized_grant(p_token text, p_edition text, p_version text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 DECLARE v_id uuid;
 BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_edition IS NULL
 OR p_edition NOT IN ('everyday','wellness','creative','money') OR p_version IS DISTINCT FROM '2027.1' THEN RETURN NULL; END IF;
 SELECT g.id INTO v_id FROM public.pp_planner_engine_grants g
 JOIN public.orders o ON o.id=g.order_id
 JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 JOIN public.shop_order_planners p ON p.order_id=o.id AND p.edition=g.edition
 WHERE o.is_test=false AND o.status IN ('paid','fulfilled')
 AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_planner_test_entitled(o.id)) AND a.access_revoked_at IS NULL
 AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
 AND p.format='full' AND g.edition=p_edition AND g.version=p_version AND g.revoked_at IS NULL
 FOR SHARE OF g,o,a,p;
 RETURN v_id;
 END $function$;
CREATE OR REPLACE FUNCTION public.pp_planner_engine_claim(p_token text, p_edition text, p_version text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 DECLARE v_order uuid; v_expected integer; v_count integer;
 BEGIN
  IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_version IS DISTINCT FROM '2027.1' THEN RETURN NULL; END IF;
  v_expected:=CASE p_edition WHEN 'everyday' THEN 30 WHEN 'wellness' THEN 35 WHEN 'creative' THEN 30 WHEN 'money' THEN 32 ELSE NULL END;
  IF v_expected IS NULL THEN RETURN NULL; END IF;
  SELECT o.id INTO v_order
  FROM public.orders o
  JOIN public.shop_checkout_attempts a ON a.order_id=o.id
  JOIN public.shop_order_planners p ON p.order_id=o.id AND p.edition=p_edition
  JOIN public.pp_planner_order_versions v ON v.order_id=p.order_id AND v.edition=p.edition AND v.version=p_version
  WHERE o.is_test=false AND o.status IN ('paid','fulfilled')
   AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_planner_test_entitled(o.id)) AND a.access_revoked_at IS NULL
   AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
   AND p.format='full'
  FOR SHARE OF o,a,p,v;
  IF v_order IS NULL THEN RETURN NULL; END IF;
  -- A revoked grant must never be re-created, even by a currently paid order.
  IF EXISTS(SELECT 1 FROM public.pp_planner_engine_grants g WHERE g.order_id=v_order AND g.edition=p_edition AND g.version=p_version AND g.revoked_at IS NOT NULL) THEN RETURN NULL; END IF;
  SELECT count(*) INTO v_count FROM public.pp_planner_included_verified(p_edition,p_version);
  IF v_count<>v_expected THEN RETURN NULL; END IF;
  INSERT INTO public.pp_planner_engine_grants(order_id,edition,version)
   VALUES(v_order,p_edition,p_version)
   ON CONFLICT(order_id,edition,version) DO NOTHING;
  -- Re-check entitlement, including a concurrent revocation, through the canonical read.
  RETURN public.pp_planner_engine_read(p_token,p_edition,p_version);
 END $function$;
CREATE OR REPLACE FUNCTION public.pp_planner_release_route(p_token text, p_edition text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 DECLARE oid uuid;
 BEGIN
  IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_edition IS NULL OR p_edition NOT IN ('everyday','wellness','creative','money') THEN RETURN NULL; END IF;
  SELECT a.order_id INTO oid FROM public.shop_checkout_attempts a WHERE a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
  IF oid IS NULL THEN RETURN jsonb_build_object('status','legacy'); END IF;
  IF NOT EXISTS(SELECT 1 FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id JOIN public.shop_order_planners p ON p.order_id=o.id WHERE o.id=oid AND NOT o.is_test AND o.status IN ('paid','fulfilled') AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_planner_test_entitled(o.id)) AND a.access_revoked_at IS NULL AND p.edition=p_edition AND p.format='full') THEN RETURN NULL; END IF;
  IF EXISTS(SELECT 1 FROM public.pp_planner_order_versions v WHERE v.order_id=oid AND v.edition=p_edition AND v.version='2027.1') THEN RETURN jsonb_build_object('status','engine','version','2027.1'); END IF;
  RETURN jsonb_build_object('status','legacy');
 END $function$;
CREATE OR REPLACE FUNCTION public.pp_private_order_sticker_library(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE oid uuid; assets jsonb; other_count bigint;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' THEN RETURN NULL; END IF;
 SELECT o.id INTO oid FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 WHERE o.is_test=false AND o.status IN ('paid','fulfilled') AND ((a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_planner_test_entitled(o.id)) OR pop_peel_private.pp_card_test_entitled(o.id) OR (a.free_confirmed_at IS NOT NULL AND a.expected_total_cents=0 AND a.promo_code='BUILDTEST100' AND o.total_cents=0 AND o.stripe_checkout_session_id IS NULL AND o.stripe_payment_intent_id IS NULL))
 AND a.access_revoked_at IS NULL AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 IF oid IS NULL THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.public_id,'title',s.title,'quantity',s.quantity) ORDER BY s.public_id),'[]'::jsonb)
 INTO assets FROM public.shop_order_assets s WHERE s.order_id=oid
 AND EXISTS (SELECT 1 FROM public.pop_peel_r2_objects r WHERE r.object_path=s.storage_path AND r.bucket_id='pop-peel-originals' AND r.status='verified' AND r.verified_at IS NOT NULL AND (r.r2_key ~ '^originals/catalog/[a-z0-9][a-z0-9_./-]{0,200}\.png$' OR r.r2_key ~ '^originals/recovered-lab/[0-9a-f]{64}\.png$') AND position('..' in r.r2_key)=0);
 SELECT (SELECT count(*) FROM public.shop_order_cards WHERE order_id=oid)+(SELECT count(*) FROM public.shop_order_planners WHERE order_id=oid)+(SELECT count(*) FROM public.shop_order_games WHERE order_id=oid) INTO other_count;
 RETURN jsonb_build_object('stickers',assets,'other_product_count',other_count,'sticker_count',(SELECT count(*) FROM public.shop_order_assets WHERE order_id=oid));
END $function$;
COMMIT;
