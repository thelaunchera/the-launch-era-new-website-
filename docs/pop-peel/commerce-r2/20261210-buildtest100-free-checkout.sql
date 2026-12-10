-- Pop & Peel single-use private free order; install as one transaction. Does NOT activate BUILDTEST100.
-- MIGRATION STEP
ALTER TABLE public.shop_checkout_attempts ADD COLUMN IF NOT EXISTS free_confirmed_at timestamptz;
-- MIGRATION STEP
ALTER TABLE public.shop_checkout_attempts DROP CONSTRAINT IF EXISTS shop_checkout_attempts_expected_total_cents_check;
-- MIGRATION STEP
ALTER TABLE public.shop_checkout_attempts ADD CONSTRAINT shop_checkout_attempts_expected_total_cents_check CHECK (expected_total_cents>0 OR (expected_total_cents=0 AND promo_code='BUILDTEST100' AND discount_cents>0 AND free_confirmed_at IS NOT NULL AND stripe_session_id IS NULL AND payment_confirmed_at IS NULL));
-- MIGRATION STEP
ALTER TABLE public.shop_checkout_attempts DROP CONSTRAINT IF EXISTS pp_free_checkout_entitlement_check;
-- MIGRATION STEP
ALTER TABLE public.shop_checkout_attempts ADD CONSTRAINT pp_free_checkout_entitlement_check CHECK (free_confirmed_at IS NULL OR (expected_total_cents=0 AND promo_code='BUILDTEST100' AND discount_cents>0 AND stripe_session_id IS NULL AND payment_confirmed_at IS NULL));
-- MIGRATION STEP
CREATE OR REPLACE FUNCTION public.pp_quote_checkout_promotion(p_code text,p_singles text[],p_packs text[],p_expected_total integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public','pg_temp'
AS $fn$
DECLARE plan jsonb; n integer;
BEGIN
 IF p_code IS NULL OR p_code !~ '^[A-Za-z0-9_-]{3,30}$' OR p_expected_total IS NULL OR p_expected_total<89 OR p_expected_total>100000 OR cardinality(coalesce(p_singles,ARRAY[]::text[]))>1000 OR cardinality(coalesce(p_packs,ARRAY[]::text[]))>100 THEN
  RETURN jsonb_build_object('valid',false,'message','Invalid promotion request');
 END IF;
 IF upper(p_code)<>'BUILDTEST100' THEN
  RETURN public.shop_quote_promotion(upper(p_code),p_singles,p_packs,p_expected_total);
 END IF;
 n:=cardinality(coalesce(p_singles,ARRAY[]::text[]));
 IF n NOT BETWEEN 1 AND 10 OR cardinality(coalesce(p_packs,ARRAY[]::text[]))<>0 OR p_expected_total IS DISTINCT FROM public.shop_price_for_sticker_count(n) THEN
  RETURN jsonb_build_object('valid',false,'message','This code is for up to 10 individual stickers only');
 END IF;
 SELECT x.value INTO plan FROM public.studio_settings s CROSS JOIN LATERAL jsonb_array_elements(s.value) x(value)
 WHERE s.key='pop_peel_discount_plans' AND upper(x.value->>'code')='BUILDTEST100' AND x.value->>'status'='active' AND x.value->>'voided' IS DISTINCT FROM 'true' LIMIT 1;
 IF plan IS NULL OR plan->>'scope'<>'singles' OR plan->>'kind'<>'Porcentaje' OR (plan->>'amount')::numeric<>100 OR (plan->>'max_uses')::integer<>1
 OR (coalesce(plan->>'start','')<>'' AND (plan->>'start')::date>(now() AT TIME ZONE 'America/New_York')::date)
 OR (coalesce(plan->>'end','')<>'' AND (plan->>'end')::date<(now() AT TIME ZONE 'America/New_York')::date)
 OR EXISTS(SELECT 1 FROM public.shop_promotion_redemptions WHERE promotion_code='BUILDTEST100' AND (status='used' OR (status='reserved' AND expires_at>now()))) THEN
  RETURN jsonb_build_object('valid',false,'message','This code is not available');
 END IF;
 RETURN jsonb_build_object('valid',true,'code','BUILDTEST100','discount_cents',p_expected_total,'eligible_cents',p_expected_total,'total_cents',0,'kind','Porcentaje','amount',100);
END
$fn$;
-- MIGRATION STEP
CREATE OR REPLACE FUNCTION public.pp_free_checkout_redeem(p_request uuid,p_singles text[],p_expected_total integer,p_code text,p_email text,p_locale text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public','extensions','pop_peel_private','pg_temp'
AS $fn$
DECLARE plan jsonb; quote jsonb; oid uuid; existing record; customer uuid; raw_key bytea; token text;
 send_now boolean:=false; message text; job_status text; n integer; title text; was_existing boolean:=false;
BEGIN
 n:=cardinality(coalesce(p_singles,ARRAY[]::text[]));
 IF p_request IS NULL OR upper(btrim(coalesce(p_code,'')))<>'BUILDTEST100' OR n NOT BETWEEN 1 AND 10
  OR p_expected_total IS NULL OR p_expected_total<89 OR p_expected_total>100000 OR p_locale NOT IN ('en','es')
  OR p_email IS NULL OR length(p_email)>254 OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  OR EXISTS(SELECT 1 FROM unnest(p_singles) x WHERE x IS NULL OR x !~ '^[a-z0-9][a-z0-9_-]{0,159}$')
 THEN RAISE EXCEPTION 'Invalid free checkout request'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('promotion:BUILDTEST100',0));
 SELECT a.order_id,a.checkout_email,a.discount_cents,a.promo_code,a.free_confirmed_at,
 a.expected_total_cents,o.status,o.total_cents,o.stripe_checkout_session_id,o.stripe_payment_intent_id
 INTO existing FROM public.shop_checkout_attempts a JOIN public.orders o ON o.id=a.order_id
 WHERE a.checkout_request_id=p_request FOR UPDATE OF a;
 was_existing:=FOUND;
 IF was_existing THEN
  IF existing.promo_code IS DISTINCT FROM 'BUILDTEST100' OR existing.free_confirmed_at IS NULL
   OR existing.expected_total_cents<>0 OR existing.total_cents<>0 OR existing.status<>'fulfilled'
   OR existing.stripe_checkout_session_id IS NOT NULL OR existing.stripe_payment_intent_id IS NOT NULL
   OR lower(existing.checkout_email) IS DISTINCT FROM lower(p_email) OR existing.discount_cents<>p_expected_total
   OR (SELECT coalesce(sum(s.quantity),0) FROM public.shop_order_assets s WHERE s.order_id=existing.order_id)<>n
   OR EXISTS(SELECT 1 FROM public.shop_order_assets s WHERE s.order_id=existing.order_id AND s.quantity<>(SELECT count(*) FROM unnest(p_singles) x WHERE x=s.public_id))
  THEN RAISE EXCEPTION 'Request already used'; END IF;
  oid:=existing.order_id;
 ELSE
  SELECT x.value INTO plan FROM public.studio_settings s CROSS JOIN LATERAL jsonb_array_elements(s.value) x(value)
   WHERE s.key='pop_peel_discount_plans' AND upper(x.value->>'code')='BUILDTEST100' AND x.value->>'status'='active' AND x.value->>'voided' IS DISTINCT FROM 'true' LIMIT 1;
  IF plan IS NULL OR plan->>'scope'<>'singles' OR plan->>'kind'<>'Porcentaje' OR (plan->>'amount')::numeric<>100 OR (plan->>'max_uses')::integer<>1
   OR (coalesce(plan->>'start','')<>'' AND (plan->>'start')::date>(now() AT TIME ZONE 'America/New_York')::date)
   OR (coalesce(plan->>'end','')<>'' AND (plan->>'end')::date<(now() AT TIME ZONE 'America/New_York')::date)
   OR EXISTS(SELECT 1 FROM public.shop_promotion_redemptions WHERE promotion_code='BUILDTEST100' AND (status='used' OR (status='reserved' AND expires_at>now())))
  THEN RAISE EXCEPTION 'Free promotion unavailable'; END IF;
  quote:=public.shop_prepare_checkout(p_request,p_singles,ARRAY[]::text[]);
  IF (quote->>'total')::integer IS DISTINCT FROM p_expected_total THEN RAISE EXCEPTION 'Price changed'; END IF;
  oid:=(quote->>'order_id')::uuid;
  PERFORM pg_advisory_xact_lock(hashtextextended(lower(p_email),1));
  SELECT id INTO customer FROM public.customers WHERE lower(email)=lower(p_email) LIMIT 1;
  IF customer IS NULL THEN
   INSERT INTO public.customers(email) VALUES(p_email) ON CONFLICT DO NOTHING RETURNING id INTO customer;
   IF customer IS NULL THEN SELECT id INTO customer FROM public.customers WHERE lower(email)=lower(p_email) LIMIT 1; END IF;
  END IF;
  IF customer IS NULL THEN RAISE EXCEPTION 'Customer unavailable'; END IF;
 END IF;
 SELECT secret INTO raw_key FROM pop_peel_private.delivery_key WHERE singleton;
 IF raw_key IS NULL THEN RAISE EXCEPTION 'Private signing key unavailable'; END IF;
 token:=rtrim(translate(encode(extensions.hmac(convert_to('pop-peel-make-v1:'||oid::text,'UTF8'),raw_key,'sha256'),'base64'),'+/','-_'),'=');
 IF NOT was_existing THEN
  UPDATE public.shop_checkout_attempts SET expected_total_cents=0,promo_code='BUILDTEST100',
   discount_cents=p_expected_total,checkout_email=p_email,delivery_locale=p_locale,free_confirmed_at=now(),
   access_token_hash=encode(extensions.digest(convert_to(token,'UTF8'),'sha256'),'hex')
   WHERE order_id=oid AND stripe_session_id IS NULL AND payment_confirmed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid free entitlement'; END IF;
  UPDATE public.orders SET total_cents=0,status='fulfilled',customer_id=customer
   WHERE id=oid AND status='pending' AND stripe_checkout_session_id IS NULL AND stripe_payment_intent_id IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid free order state'; END IF;
  INSERT INTO public.shop_promotion_redemptions(promotion_code,order_id,discount_cents,status,used_at,expires_at)
   VALUES('BUILDTEST100',oid,p_expected_total,'used',now(),now()+interval '365 days');
 END IF;
 INSERT INTO public.shop_delivery_jobs(order_id) VALUES(oid) ON CONFLICT DO NOTHING;
 UPDATE public.shop_delivery_jobs SET status='processing',attempts=attempts+1,last_attempt_at=now()
 WHERE order_id=oid AND (status IN ('pending','failed') OR (status='processing' AND last_attempt_at<now()-interval '5 minutes'));
 send_now:=FOUND;
 SELECT status INTO job_status FROM public.shop_delivery_jobs WHERE order_id=oid;
 IF send_now THEN
  title:=case when p_locale='es' then 'Tus stickers gratis ('||n||')' else 'Your free stickers ('||n||')' end;
  message:=public.pp_render_purchase_email(p_email,p_locale,
   'https://thelaunchera.com/pop-and-peel/download/?lang='||p_locale||'#'||token,title,'$0.00',NULL,NULL,NULL,NULL,false);
 END IF;
 RETURN jsonb_build_object('status','ready','order_id',oid,'token',token,
  'email',p_email,'locale',p_locale,'send',send_now,'email_status',job_status,'email_payload',message);
END
$fn$;
-- MIGRATION STEP
CREATE OR REPLACE FUNCTION public.pp_free_checkout_delivery_failed(p_order uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public','pg_temp'
AS $fn$
BEGIN
 UPDATE public.shop_delivery_jobs j SET status='failed' FROM public.orders o
 JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 WHERE j.order_id=p_order AND j.order_id=o.id AND j.status='processing'
 AND o.total_cents=0 AND o.status='fulfilled' AND a.free_confirmed_at IS NOT NULL
 AND a.promo_code='BUILDTEST100' AND a.payment_confirmed_at IS NULL;
 RETURN FOUND;
END
$fn$;
-- MIGRATION STEP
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
 WHERE o.is_test=false AND o.status IN ('paid','fulfilled') AND (a.payment_confirmed_at IS NOT NULL OR (a.free_confirmed_at IS NOT NULL AND a.expected_total_cents=0 AND a.promo_code='BUILDTEST100' AND o.total_cents=0 AND o.stripe_checkout_session_id IS NULL AND o.stripe_payment_intent_id IS NULL))
 AND a.access_revoked_at IS NULL AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 IF oid IS NULL THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.public_id,'title',s.title,'quantity',s.quantity) ORDER BY s.public_id),'[]'::jsonb)
 INTO assets FROM public.shop_order_assets s WHERE s.order_id=oid
 AND EXISTS (SELECT 1 FROM public.pop_peel_r2_objects r WHERE r.object_path=s.storage_path AND r.bucket_id='pop-peel-originals' AND r.status='verified' AND r.verified_at IS NOT NULL AND (r.r2_key ~ '^originals/catalog/[a-z0-9][a-z0-9_./-]{0,200}\.png$' OR r.r2_key ~ '^originals/recovered-lab/[0-9a-f]{64}\.png$') AND position('..' in r.r2_key)=0);
 SELECT (SELECT count(*) FROM public.shop_order_cards WHERE order_id=oid)+(SELECT count(*) FROM public.shop_order_planners WHERE order_id=oid)+(SELECT count(*) FROM public.shop_order_games WHERE order_id=oid) INTO other_count;
 RETURN jsonb_build_object('stickers',assets,'other_product_count',other_count,'sticker_count',(SELECT count(*) FROM public.shop_order_assets WHERE order_id=oid));
END $function$
;
-- MIGRATION STEP
CREATE OR REPLACE FUNCTION public.pp_authorize_paid_r2_asset(p_token text, p_asset text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE k text; matches bigint;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_asset IS NULL OR length(p_asset)>200 THEN RETURN NULL; END IF;
 SELECT min(r.r2_key),count(DISTINCT r.r2_key) INTO k,matches
 FROM public.shop_checkout_attempts a JOIN public.orders o ON o.id=a.order_id
 JOIN public.shop_order_assets s ON s.order_id=o.id
 JOIN public.pop_peel_r2_objects r ON r.object_path=s.storage_path AND r.bucket_id='pop-peel-originals'
 WHERE a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
 AND (a.payment_confirmed_at IS NOT NULL OR (a.free_confirmed_at IS NOT NULL AND a.expected_total_cents=0 AND a.promo_code='BUILDTEST100' AND o.total_cents=0 AND o.stripe_checkout_session_id IS NULL AND o.stripe_payment_intent_id IS NULL)) AND a.access_revoked_at IS NULL
 AND o.is_test=false AND o.status IN ('paid','fulfilled') AND s.public_id=p_asset
 AND r.status='verified' AND r.verified_at IS NOT NULL AND (r.r2_key ~ '^originals/catalog/[a-z0-9][a-z0-9_./-]{0,200}\.png$' OR r.r2_key ~ '^originals/recovered-lab/[0-9a-f]{64}\.png$') AND position('..' in r.r2_key)=0;
 IF matches<>1 THEN RETURN NULL; END IF;
 RETURN k;
END $function$
;
-- MIGRATION STEP
REVOKE ALL ON FUNCTION public.pp_free_checkout_redeem(uuid,text[],integer,text,text,text) FROM PUBLIC;
-- MIGRATION STEP
GRANT EXECUTE ON FUNCTION public.pp_free_checkout_redeem(uuid,text[],integer,text,text,text) TO pp_worker;
-- MIGRATION STEP
REVOKE ALL ON FUNCTION public.pp_free_checkout_delivery_failed(uuid) FROM PUBLIC;
-- MIGRATION STEP
GRANT EXECUTE ON FUNCTION public.pp_free_checkout_delivery_failed(uuid) TO pp_worker;
