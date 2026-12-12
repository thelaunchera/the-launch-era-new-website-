BEGIN;
CREATE OR REPLACE FUNCTION public.pp_planner_test_quote(p_code text,p_planners text[],p_total integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $$
DECLARE plan jsonb; total integer; n integer;
BEGIN
 n:=cardinality(p_planners);
 IF p_code IS DISTINCT FROM 'PLANNERTEST100' OR n IS NULL OR n NOT BETWEEN 1 AND 4 OR p_total IS NULL OR EXISTS(SELECT 1 FROM unnest(p_planners) x WHERE x IS NULL OR x NOT IN ('everyday-full','wellness-full','creative-full','money-full')) OR (SELECT count(DISTINCT x) FROM unnest(p_planners) x)<>n THEN RETURN '{"valid":false}'::jsonb; END IF;
 SELECT x INTO plan FROM public.studio_settings s CROSS JOIN LATERAL jsonb_array_elements(s.value) x WHERE s.key='pop_peel_discount_plans' AND x->>'code'=p_code AND x->>'status'='active' AND x->>'voided'='false' LIMIT 1;
 IF plan IS NULL OR plan->>'scope' IS DISTINCT FROM 'selected_planners' OR plan->>'kind' IS DISTINCT FROM 'Porcentaje' OR plan->>'amount' IS DISTINCT FROM '100' OR plan->>'max_uses' IS DISTINCT FROM '1' OR NOT (plan->'target_ids' @> to_jsonb(p_planners)) OR EXISTS(SELECT 1 FROM public.shop_promotion_redemptions WHERE promotion_code=p_code AND (status='used' OR (status='reserved' AND expires_at>now()))) THEN RETURN '{"valid":false}'::jsonb; END IF;
 SELECT sum((public.pp_public_checkout_catalog()->'planner_prices'->'prices'->>x)::integer) INTO total FROM unnest(p_planners) x;
 IF total IS DISTINCT FROM p_total OR total<89 THEN RETURN '{"valid":false}'::jsonb; END IF;
 RETURN jsonb_build_object('valid',true,'code',p_code,'total_cents',0,'discount_cents',total,'amount',100);
END $$;
CREATE OR REPLACE FUNCTION public.pp_planner_test_redeem(p_request uuid, p_code text, p_planners text[], p_expected_total integer, p_email text, p_locale text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pop_peel_private', 'pg_temp'
AS $function$
DECLARE plan jsonb; quote jsonb; oid uuid; existing record; customer uuid; raw_key bytea; token text;
 send_now boolean:=false; message text; job_status text; n integer; title text; was_existing boolean:=false;
BEGIN
 n:=cardinality(coalesce(p_planners,ARRAY[]::text[]));
 IF p_request IS NULL OR upper(btrim(coalesce(p_code,'')))<>'PLANNERTEST100' OR n NOT BETWEEN 1 AND 4
  OR p_expected_total IS NULL OR p_expected_total<89 OR p_expected_total>100000 OR p_locale NOT IN ('en','es')
  OR p_email IS NULL OR length(p_email)>254 OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  OR EXISTS(SELECT 1 FROM unnest(p_planners) x WHERE x IS NULL OR x NOT IN ('everyday-full','wellness-full','creative-full','money-full'))
 OR (SELECT count(DISTINCT x) FROM unnest(p_planners) x)<>n OR NOT EXISTS(SELECT 1 FROM neon_auth."user" u WHERE lower(u.email)=lower(p_email) AND public.pp_studio_neon_admin_allowed(u.id))
 THEN RAISE EXCEPTION 'Invalid free checkout request'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('promotion:PLANNERTEST100',0));
 SELECT a.order_id,a.checkout_email,a.discount_cents,a.promo_code,a.free_confirmed_at,
 a.expected_total_cents,o.status,o.total_cents,o.stripe_checkout_session_id,o.stripe_payment_intent_id
 INTO existing FROM public.shop_checkout_attempts a JOIN public.orders o ON o.id=a.order_id
 WHERE a.checkout_request_id=p_request FOR UPDATE OF a;
 was_existing:=FOUND;
 IF was_existing THEN
  IF existing.promo_code IS DISTINCT FROM 'PLANNERTEST100' OR existing.free_confirmed_at IS NULL
   OR existing.expected_total_cents<>0 OR existing.total_cents<>0 OR existing.status<>'fulfilled'
   OR existing.stripe_checkout_session_id IS NOT NULL OR existing.stripe_payment_intent_id IS NOT NULL
   OR lower(existing.checkout_email) IS DISTINCT FROM lower(p_email) OR existing.discount_cents<>p_expected_total
   OR (SELECT count(*) FROM public.shop_order_planners s WHERE s.order_id=existing.order_id)<>n
   OR EXISTS(SELECT 1 FROM public.shop_order_planners s WHERE s.order_id=existing.order_id AND (s.edition||'-'||s.format)<>ALL(p_planners)) OR NOT pop_peel_private.pp_planner_test_entitled(existing.order_id)
  THEN RAISE EXCEPTION 'Request already used'; END IF;
  oid:=existing.order_id;
 ELSE
  SELECT x.value INTO plan FROM public.studio_settings s CROSS JOIN LATERAL jsonb_array_elements(s.value) x(value)
   WHERE s.key='pop_peel_discount_plans' AND upper(x.value->>'code')='PLANNERTEST100' AND x.value->>'status'='active' AND x.value->>'voided' IS DISTINCT FROM 'true' LIMIT 1;
  IF plan IS NULL OR plan->>'scope'<>'selected_planners' OR plan->>'kind'<>'Porcentaje' OR (plan->>'amount')::numeric<>100 OR (plan->>'max_uses')::integer<>1
   OR (coalesce(plan->>'start','')<>'' AND (plan->>'start')::date>(now() AT TIME ZONE 'America/New_York')::date)
   OR (coalesce(plan->>'end','')<>'' AND (plan->>'end')::date<(now() AT TIME ZONE 'America/New_York')::date)
   OR EXISTS(SELECT 1 FROM public.shop_promotion_redemptions WHERE promotion_code='PLANNERTEST100' AND (status='used' OR (status='reserved' AND expires_at>now())))
  THEN RAISE EXCEPTION 'Free promotion unavailable'; END IF;
  IF public.pp_planner_test_quote(p_code,p_planners,p_expected_total)->>'valid' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Promotion unavailable'; END IF;
  quote:=public.pp_prepare_live_checkout(p_request,ARRAY[]::text[],ARRAY[]::text[],'[]'::jsonb,p_planners,p_expected_total,ARRAY[]::text[],'',false);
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
  UPDATE public.shop_checkout_attempts SET expected_total_cents=0,promo_code='PLANNERTEST100',
   discount_cents=p_expected_total,checkout_email=p_email,delivery_locale=p_locale,free_confirmed_at=now(),
   analytics_traffic_class='internal',access_token_hash=encode(extensions.digest(convert_to(token,'UTF8'),'sha256'),'hex')
   WHERE order_id=oid AND stripe_session_id IS NULL AND payment_confirmed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid free entitlement'; END IF;
  UPDATE public.orders SET total_cents=0,status='fulfilled',customer_id=customer
   WHERE id=oid AND status='pending' AND stripe_checkout_session_id IS NULL AND stripe_payment_intent_id IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid free order state'; END IF;
  INSERT INTO public.shop_promotion_redemptions(promotion_code,order_id,discount_cents,status,used_at,expires_at)
   VALUES('PLANNERTEST100',oid,p_expected_total,'used',now(),now()+interval '365 days');
  INSERT INTO public.pp_planner_order_versions(order_id,edition,version) SELECT oid,p.edition,'2027.1' FROM public.shop_order_planners p WHERE p.order_id=oid AND p.format='full' ON CONFLICT(order_id,edition) DO NOTHING;
  IF NOT pop_peel_private.pp_planner_test_entitled(oid) THEN RAISE EXCEPTION 'Invalid planner test entitlement'; END IF;
 END IF;
 INSERT INTO public.shop_delivery_jobs(order_id) VALUES(oid) ON CONFLICT DO NOTHING;
 UPDATE public.shop_delivery_jobs SET status='processing',attempts=attempts+1,last_attempt_at=now()
 WHERE order_id=oid AND (status IN ('pending','failed') OR (status='processing' AND last_attempt_at<now()-interval '5 minutes'));
 send_now:=FOUND;
 SELECT status INTO job_status FROM public.shop_delivery_jobs WHERE order_id=oid;
 IF send_now THEN
  title:=case when p_locale='es' then 'Tus planners gratis ('||n||')' else 'Your free planners ('||n||')' end;
  message:=public.pp_render_purchase_email(p_email,p_locale,
   'https://thelaunchera.com/pop-and-peel/download/?lang='||p_locale||'#'||token,title,'$0.00',NULL,NULL,NULL,NULL,false);
 END IF;
 RETURN jsonb_build_object('status','ready','order_id',oid,'token',token,
  'email',p_email,'locale',p_locale,'send',send_now,'email_status',job_status,'email_payload',message);
END
$function$;
CREATE OR REPLACE FUNCTION public.pp_planner_test_delivery_failed(p_order uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $$ BEGIN IF NOT pop_peel_private.pp_planner_test_entitled(p_order) THEN RETURN false; END IF; UPDATE public.shop_delivery_jobs SET status='failed' WHERE order_id=p_order AND status='processing'; RETURN FOUND; END $$;
REVOKE ALL ON FUNCTION public.pp_planner_test_quote(text,text[],integer),public.pp_planner_test_redeem(uuid,text,text[],integer,text,text),public.pp_planner_test_delivery_failed(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_planner_test_quote(text,text[],integer),public.pp_planner_test_redeem(uuid,text,text[],integer,text,text),public.pp_planner_test_delivery_failed(uuid) TO pp_worker;
COMMIT;
