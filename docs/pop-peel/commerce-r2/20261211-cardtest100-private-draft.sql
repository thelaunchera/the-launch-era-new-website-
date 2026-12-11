-- Draft migration. Install only after QA; does not issue or activate a code.
-- Private one-use capability. No credentials or actual owner email in source.
BEGIN;
CREATE TABLE pop_peel_private.pp_card_test_grant (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 code_sha256 text NOT NULL CHECK(code_sha256 ~ '^[a-f0-9]{64}$'),
 owner_subject uuid NOT NULL,
 expires_at timestamptz NOT NULL,
 order_id uuid UNIQUE REFERENCES public.orders(id),
 redeemed_at timestamptz,
 CHECK((order_id IS NULL)=(redeemed_at IS NULL))
);
REVOKE ALL ON pop_peel_private.pp_card_test_grant FROM PUBLIC,pp_worker;
CREATE FUNCTION pop_peel_private.pp_card_test_entitled(p_order uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $fn$
 SELECT EXISTS(SELECT 1 FROM pop_peel_private.pp_card_test_grant g
 JOIN public.orders o ON o.id=g.order_id
 JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 WHERE g.order_id=p_order AND g.redeemed_at IS NOT NULL AND o.is_test=false
 AND o.status='fulfilled' AND o.total_cents=0 AND o.stripe_checkout_session_id IS NULL AND o.stripe_payment_intent_id IS NULL
 AND a.promo_code='CARDTEST100' AND a.free_confirmed_at IS NOT NULL AND a.expected_total_cents=0
 AND a.discount_cents>0 AND a.stripe_session_id IS NULL AND a.payment_confirmed_at IS NULL AND a.access_revoked_at IS NULL
 AND (SELECT count(*) FROM public.shop_order_cards c WHERE c.order_id=o.id)=1
 AND NOT EXISTS(SELECT 1 FROM public.shop_order_assets s WHERE s.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM public.shop_order_planners p WHERE p.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM public.shop_order_games x WHERE x.order_id=o.id));
$fn$;
REVOKE ALL ON FUNCTION pop_peel_private.pp_card_test_entitled(uuid) FROM PUBLIC,pp_worker;
ALTER TABLE public.shop_checkout_attempts DROP CONSTRAINT pp_free_checkout_entitlement_check;
ALTER TABLE public.shop_checkout_attempts ADD CONSTRAINT pp_free_checkout_entitlement_check CHECK (((free_confirmed_at IS NULL) OR ((expected_total_cents = 0) AND (promo_code IN ('BUILDTEST100','CARDTEST100')) AND (discount_cents > 0) AND (stripe_session_id IS NULL) AND (payment_confirmed_at IS NULL))));
ALTER TABLE public.shop_checkout_attempts DROP CONSTRAINT shop_checkout_attempts_expected_total_cents_check;
ALTER TABLE public.shop_checkout_attempts ADD CONSTRAINT shop_checkout_attempts_expected_total_cents_check CHECK (((expected_total_cents > 0) OR ((expected_total_cents = 0) AND (promo_code IN ('BUILDTEST100','CARDTEST100')) AND (discount_cents > 0) AND (free_confirmed_at IS NOT NULL) AND (stripe_session_id IS NULL) AND (payment_confirmed_at IS NULL))));

CREATE OR REPLACE FUNCTION public.pp_card_delivery_read(p_share uuid, p_token text, p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE item public.shop_order_cards%ROWTYPE;
BEGIN
 IF p_share IS NOT NULL AND p_token IS NULL AND p_key IS NULL THEN
  SELECT c.* INTO item FROM public.shop_order_cards c WHERE c.share_id=p_share;
 ELSIF p_share IS NULL AND p_token ~ '^[A-Za-z0-9_-]{43}$' AND length(p_key) BETWEEN 1 AND 200 THEN
  SELECT c.* INTO item FROM public.shop_order_cards c
  JOIN public.shop_checkout_attempts a ON a.order_id=c.order_id
  WHERE c.card_key=p_key AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 ELSE RETURN NULL;
 END IF;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF NOT EXISTS (
   SELECT FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
   WHERE o.id=item.order_id AND NOT o.is_test AND o.status IN ('paid','fulfilled')
   AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_card_test_entitled(a.order_id)) AND a.access_revoked_at IS NULL
   AND (p_share IS NOT NULL OR a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex'))
 ) THEN RETURN '{"unavailable":true}'::jsonb; END IF;
 RETURN jsonb_build_object('share_id',item.share_id,'has_extras',item.extras_ref IS NOT NULL,
   'card',jsonb_build_object('key',item.card_key,'id',item.design_id,'format',item.format,
   'lang',item.language,'bg',item.background_id,'to',item.recipient,'from',item.sender,'message',item.message));
END;
$function$;

CREATE OR REPLACE FUNCTION public.pp_card_order_artwork_resolve(p_token text, p_card_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE result jsonb;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_card_key IS NULL OR length(p_card_key) NOT BETWEEN 1 AND 200 THEN RETURN NULL; END IF;
 SELECT jsonb_build_object('design_id',v.design_id,'language',v.language,'version_no',v.version_no,'r2_key',v.r2_key,'sha256',v.sha256,'size_bytes',v.size_bytes,'mime_type',v.mime_type)
 INTO STRICT result
 FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 JOIN public.shop_order_cards c ON c.order_id=o.id AND c.card_key=p_card_key
 JOIN public.pp_card_order_artwork_versions m ON m.order_id=c.order_id AND m.card_key=c.card_key AND m.design_id=c.design_id AND m.language=c.language
 JOIN public.pp_card_artwork_versions v ON v.design_id=m.design_id AND v.language=m.language AND v.version_no=m.version_no
 JOIN public.pop_peel_r2_objects l ON l.bucket_id=v.bucket_id AND l.object_path=v.object_path
 WHERE o.is_test=false AND o.status IN ('paid','fulfilled') AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_card_test_entitled(a.order_id)) AND a.access_revoked_at IS NULL
 AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
 AND l.status='verified' AND l.verified_at IS NOT NULL AND l.r2_key=v.r2_key AND l.sha256=v.sha256 AND l.source_bytes=v.size_bytes AND l.mime_type=v.mime_type;
 RETURN result;
 EXCEPTION WHEN no_data_found OR too_many_rows THEN RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.pp_card_share_artwork_resolve(p_share_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE result jsonb;
BEGIN
 IF p_share_id IS NULL THEN RETURN NULL; END IF;
 SELECT jsonb_build_object('design_id',v.design_id,'language',v.language,'version_no',v.version_no,'r2_key',v.r2_key,'sha256',v.sha256,'size_bytes',v.size_bytes,'mime_type',v.mime_type)
 INTO STRICT result
 FROM public.shop_order_cards c
 JOIN public.orders o ON o.id=c.order_id
 JOIN public.pp_card_order_artwork_versions m ON m.order_id=c.order_id AND m.card_key=c.card_key AND m.design_id=c.design_id AND m.language=c.language
 JOIN public.pp_card_artwork_versions v ON v.design_id=m.design_id AND v.language=m.language AND v.version_no=m.version_no
 JOIN public.pop_peel_r2_objects l ON l.bucket_id=v.bucket_id AND l.object_path=v.object_path
 WHERE c.share_id=p_share_id AND o.is_test=false AND o.status IN ('paid','fulfilled')
 AND EXISTS(SELECT 1 FROM public.shop_checkout_attempts a WHERE a.order_id=o.id AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_card_test_entitled(a.order_id)) AND a.access_revoked_at IS NULL)
 AND l.status='verified' AND l.verified_at IS NOT NULL AND l.r2_key=v.r2_key AND l.sha256=v.sha256 AND l.source_bytes=v.size_bytes AND l.mime_type=v.mime_type;
 RETURN result;
 EXCEPTION WHEN no_data_found OR too_many_rows THEN RETURN NULL;
END;
$function$;

CREATE OR REPLACE FUNCTION public.pp_private_card_personalization_manifest(p_share uuid, p_token text, p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE item public.shop_order_cards%ROWTYPE;
 d public.shop_card_extras_drafts%ROWTYPE;
 cover public.shop_card_extras_drafts%ROWTYPE;
 o public.pop_peel_r2_objects%ROWTYPE;
 matches bigint; settings jsonb; media jsonb:='{}'::jsonb; kind text; object_ref uuid; expected_bytes integer; expected_mime text; v_path text;
BEGIN
 IF p_share IS NOT NULL AND p_token IS NULL AND p_key IS NULL THEN
  SELECT count(*) INTO matches FROM public.shop_order_cards c WHERE c.share_id=p_share;
  IF matches<>1 THEN RETURN NULL; END IF;
  SELECT c.* INTO item FROM public.shop_order_cards c WHERE c.share_id=p_share;
 ELSIF p_share IS NULL AND p_token ~ '^[A-Za-z0-9_-]{43}$' AND length(p_key) BETWEEN 1 AND 200 THEN
  SELECT count(*) INTO matches FROM public.shop_checkout_attempts a WHERE a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
  IF matches<>1 THEN RETURN NULL; END IF;
  SELECT c.* INTO item FROM public.shop_order_cards c JOIN public.shop_checkout_attempts a ON a.order_id=c.order_id
   WHERE c.card_key=p_key AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 ELSE RETURN NULL;
 END IF;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.orders x JOIN public.shop_checkout_attempts a ON a.order_id=x.id
  WHERE x.id=item.order_id AND NOT x.is_test AND x.status IN ('paid','fulfilled') AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_card_test_entitled(a.order_id)) AND a.access_revoked_at IS NULL
  AND (p_share IS NOT NULL OR a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex'))) THEN RETURN NULL; END IF;
 IF item.extras_ref IS NULL THEN
  IF item.design_id='vintage-new-personal-cover' THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('kind','standard');
 END IF;
 SELECT e.* INTO d FROM public.shop_card_extras_drafts e WHERE e.ref=item.extras_ref AND e.card_key::text=item.card_key AND e.ready;
 IF NOT FOUND OR jsonb_typeof(d.settings) IS DISTINCT FROM 'object' OR d.settings ? 'coverDraftOnly' THEN RETURN NULL; END IF;
 IF (item.design_id='vintage-new-personal-cover') IS DISTINCT FROM (d.settings ? 'coverRef') THEN RETURN NULL; END IF;
 IF d.settings ? 'coverRef' THEN
  IF coalesce(d.settings->>'coverRef','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RETURN NULL; END IF;
  SELECT e.* INTO cover FROM public.shop_card_extras_drafts e WHERE e.ref=(d.settings->>'coverRef')::uuid AND e.card_key=d.card_key AND NOT e.ready
   AND e.settings->'coverDraftOnly'='true'::jsonb AND e.settings->'coverReady'='true'::jsonb;
  IF NOT FOUND OR cover.photo_mime IS DISTINCT FROM 'image/jpeg' OR coalesce(cover.photo_bytes,0) NOT BETWEEN 128 AND 360000 THEN RETURN NULL; END IF;
 END IF;
 IF coalesce(d.photo_bytes,0)<0 OR coalesce(d.audio_bytes,0)<0 THEN RETURN NULL; END IF;
 IF d.settings->'frontOnly'='true'::jsonb AND (coalesce(d.photo_bytes,0)>0 OR coalesce(d.audio_bytes,0)>0) THEN RETURN NULL; END IF;
 FOR kind IN SELECT unnest(ARRAY['photo','audio','cover']) LOOP
  IF kind='photo' THEN object_ref:=d.ref;expected_bytes:=coalesce(d.photo_bytes,0);expected_mime:=d.photo_mime;
  ELSIF kind='audio' THEN object_ref:=d.ref;expected_bytes:=coalesce(d.audio_bytes,0);expected_mime:=d.audio_mime;
  ELSE object_ref:=cover.ref;expected_bytes:=coalesce(cover.photo_bytes,0);expected_mime:=cover.photo_mime; END IF;
  IF expected_bytes=0 THEN CONTINUE; END IF;
  IF kind='audio' THEN
   IF expected_bytes NOT BETWEEN 16 AND 2097152 OR expected_mime IS NULL OR expected_mime NOT IN ('audio/mp4','audio/webm','audio/mpeg','audio/ogg','audio/wav') THEN RETURN NULL; END IF;
  ELSIF expected_bytes NOT BETWEEN 128 AND 360000 OR expected_mime IS DISTINCT FROM 'image/jpeg' THEN RETURN NULL; END IF;
  v_path:=(CASE WHEN kind='audio' THEN 'audio/' ELSE 'photo/' END)||object_ref::text;
  SELECT r.* INTO o FROM public.pop_peel_r2_objects r WHERE r.bucket_id='pop-peel-card-delivery'
   AND r.object_path=v_path AND r.r2_key='card-delivery/'||v_path AND r.status='verified' AND r.verified_at IS NOT NULL
   AND r.source_bytes=expected_bytes AND r.mime_type=expected_mime AND r.sha256 ~ '^[a-f0-9]{64}$';
  IF NOT FOUND THEN RETURN NULL; END IF;
  media:=media||jsonb_build_object(kind,jsonb_build_object('key',o.r2_key,'bytes',o.source_bytes,'mime',o.mime_type,'sha256',o.sha256));
 END LOOP;
 -- Only known settings; Worker must normalize each field and separately authorize decoration assets.
 SELECT coalesce(jsonb_object_agg(k,v),'{}'::jsonb) INTO settings FROM jsonb_each(d.settings) e(k,v)
 WHERE k IN ('frontOnly','frontText','atelierDesign','font','color','audioKind','reveal','curtain','intro','back','stickers');
 RETURN jsonb_build_object('kind','personalized','settings',settings,'media',media);
END;
$function$;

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
 WHERE o.is_test=false AND o.status IN ('paid','fulfilled') AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_card_test_entitled(o.id) OR (a.free_confirmed_at IS NOT NULL AND a.expected_total_cents=0 AND a.promo_code='BUILDTEST100' AND o.total_cents=0 AND o.stripe_checkout_session_id IS NULL AND o.stripe_payment_intent_id IS NULL))
 AND a.access_revoked_at IS NULL AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 IF oid IS NULL THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.public_id,'title',s.title,'quantity',s.quantity) ORDER BY s.public_id),'[]'::jsonb)
 INTO assets FROM public.shop_order_assets s WHERE s.order_id=oid
 AND EXISTS (SELECT 1 FROM public.pop_peel_r2_objects r WHERE r.object_path=s.storage_path AND r.bucket_id='pop-peel-originals' AND r.status='verified' AND r.verified_at IS NOT NULL AND (r.r2_key ~ '^originals/catalog/[a-z0-9][a-z0-9_./-]{0,200}\.png$' OR r.r2_key ~ '^originals/recovered-lab/[0-9a-f]{64}\.png$') AND position('..' in r.r2_key)=0);
 SELECT (SELECT count(*) FROM public.shop_order_cards WHERE order_id=oid)+(SELECT count(*) FROM public.shop_order_planners WHERE order_id=oid)+(SELECT count(*) FROM public.shop_order_games WHERE order_id=oid) INTO other_count;
 RETURN jsonb_build_object('stickers',assets,'other_product_count',other_count,'sticker_count',(SELECT count(*) FROM public.shop_order_assets WHERE order_id=oid));
END $function$;

CREATE FUNCTION public.pp_card_test_quote(p_code text,p_cards jsonb,p_total integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $fn$
DECLARE q jsonb;
BEGIN
 IF p_code IS NULL OR p_code !~ '^CARDTEST100-[A-F0-9]{16}$' OR p_total IS NULL OR p_total NOT BETWEEN 89 AND 100000
 OR jsonb_typeof(p_cards) IS DISTINCT FROM 'array' THEN RETURN '{"valid":false}'::jsonb; END IF;
 IF jsonb_array_length(p_cards)<>1 OR coalesce(p_cards#>>'{0,extras_ref}','') !~ '^[a-f0-9-]{36}$'
 OR p_cards#>>'{0,format}' IS DISTINCT FROM 'animated' THEN RETURN '{"valid":false}'::jsonb; END IF;
 IF NOT EXISTS(SELECT 1 FROM pop_peel_private.pp_card_test_grant g WHERE g.order_id IS NULL AND g.expires_at>now()
 AND g.code_sha256=encode(extensions.digest(convert_to(p_code,'UTF8'),'sha256'),'hex')
 AND public.pp_studio_neon_admin_allowed(g.owner_subject)) THEN RETURN '{"valid":false}'::jsonb; END IF;
 q:=public.shop_quote_cards(p_cards);
 IF (q->>'total')::integer IS DISTINCT FROM p_total THEN RETURN '{"valid":false}'::jsonb; END IF;
 RETURN jsonb_build_object('valid',true,'code','CARDTEST100','discount_cents',p_total,'total_cents',0,'amount',100);
END;
$fn$;
CREATE FUNCTION public.pp_card_test_redeem(p_request uuid,p_code text,p_cards jsonb,p_total integer,p_email text,p_locale text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $fn$
DECLARE g pop_peel_private.pp_card_test_grant%ROWTYPE; q jsonb; oid uuid; customer uuid; raw_key bytea; tok text; sh uuid; v_email text; payload jsonb; send_now boolean; job_status text; url text; recipient_url text;
BEGIN
 IF p_request IS NULL OR p_code IS NULL OR p_code !~ '^CARDTEST100-[A-F0-9]{16}$' OR p_total IS NULL OR p_total NOT BETWEEN 89 AND 100000
 OR p_locale IS NULL OR p_locale NOT IN ('en','es') OR p_email IS NULL OR length(p_email)>254 OR jsonb_typeof(p_cards) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Unavailable'; END IF;
 IF jsonb_array_length(p_cards)<>1 OR p_cards#>>'{0,format}' IS DISTINCT FROM 'animated' THEN RAISE EXCEPTION 'Unavailable'; END IF;
 SELECT * INTO g FROM pop_peel_private.pp_card_test_grant WHERE singleton AND code_sha256=encode(extensions.digest(convert_to(p_code,'UTF8'),'sha256'),'hex') FOR UPDATE;
 IF NOT FOUND OR g.expires_at<=now() OR NOT public.pp_studio_neon_admin_allowed(g.owner_subject) THEN RAISE EXCEPTION 'Unavailable'; END IF;
 SELECT lower(btrim(n.email)) INTO v_email FROM neon_auth."user" n WHERE n.id=g.owner_subject;
 IF v_email IS NULL OR v_email IS DISTINCT FROM lower(btrim(p_email)) THEN RAISE EXCEPTION 'Unavailable'; END IF;
 IF g.order_id IS NOT NULL THEN
  oid:=g.order_id;
  IF NOT pop_peel_private.pp_card_test_entitled(oid) OR NOT EXISTS(SELECT 1 FROM public.shop_checkout_attempts a JOIN public.shop_order_cards c ON c.order_id=a.order_id
  WHERE a.order_id=oid AND a.checkout_request_id=p_request AND a.checkout_email=v_email AND a.discount_cents=p_total AND a.delivery_locale=p_locale
  AND c.card_key=p_cards#>>'{0,key}' AND c.extras_ref::text=p_cards#>>'{0,extras_ref}' AND c.design_id=p_cards#>>'{0,id}') THEN RAISE EXCEPTION 'Unavailable'; END IF;
 ELSE
  q:=public.pp_card_test_quote(p_code,p_cards,p_total);
  IF q->>'valid' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Unavailable'; END IF;
  q:=public.pp_prepare_live_checkout(p_request,ARRAY[]::text[],ARRAY[]::text[],p_cards,ARRAY[]::text[],p_total,ARRAY[]::text[],'',false);
  oid:=(q->>'order_id')::uuid;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_email,1));
  SELECT id INTO customer FROM public.customers WHERE lower(public.customers.email)=v_email LIMIT 1;
  IF customer IS NULL THEN INSERT INTO public.customers(email) VALUES(v_email) ON CONFLICT DO NOTHING RETURNING id INTO customer;
   IF customer IS NULL THEN SELECT id INTO customer FROM public.customers WHERE lower(public.customers.email)=v_email LIMIT 1; END IF;
  END IF;
  IF customer IS NULL THEN RAISE EXCEPTION 'Unavailable'; END IF;
  SELECT secret INTO raw_key FROM pop_peel_private.delivery_key WHERE singleton;
  IF raw_key IS NULL THEN RAISE EXCEPTION 'Unavailable'; END IF;
  tok:=rtrim(translate(encode(extensions.hmac(convert_to('pop-peel-make-v1:'||oid::text,'UTF8'),raw_key,'sha256'),'base64'),'+/','-_'),'=');
  UPDATE public.shop_checkout_attempts SET expected_total_cents=0,promo_code='CARDTEST100',discount_cents=p_total,checkout_email=v_email,delivery_locale=p_locale,free_confirmed_at=now(),access_token_hash=encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex'),analytics_traffic_class='internal' WHERE order_id=oid AND stripe_session_id IS NULL AND payment_confirmed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unavailable'; END IF;
  UPDATE public.orders SET total_cents=0,status='fulfilled',customer_id=customer WHERE id=oid AND status='pending' AND stripe_checkout_session_id IS NULL AND stripe_payment_intent_id IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unavailable'; END IF;
  UPDATE public.shop_order_cards SET share_id=coalesce(share_id,gen_random_uuid()) WHERE order_id=oid;
  UPDATE pop_peel_private.pp_card_test_grant SET order_id=oid,redeemed_at=now() WHERE singleton AND order_id IS NULL;
  IF NOT FOUND OR NOT pop_peel_private.pp_card_test_entitled(oid) THEN RAISE EXCEPTION 'Unavailable'; END IF;
  INSERT INTO public.shop_promotion_redemptions(promotion_code,order_id,discount_cents,status,used_at,expires_at) VALUES('CARDTEST100',oid,p_total,'used',now(),g.expires_at);
 END IF;
 SELECT secret INTO raw_key FROM pop_peel_private.delivery_key WHERE singleton;
 IF raw_key IS NULL THEN RAISE EXCEPTION 'Unavailable'; END IF;
 tok:=rtrim(translate(encode(extensions.hmac(convert_to('pop-peel-make-v1:'||oid::text,'UTF8'),raw_key,'sha256'),'base64'),'+/','-_'),'=');
 IF NOT EXISTS(SELECT 1 FROM public.shop_checkout_attempts WHERE order_id=oid AND access_token_hash=encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex')) THEN RAISE EXCEPTION 'Unavailable'; END IF;
 SELECT share_id INTO STRICT sh FROM public.shop_order_cards WHERE order_id=oid;
 IF sh IS NULL THEN RAISE EXCEPTION 'Unavailable'; END IF;
 url:='https://thelaunchera.com/pop-and-peel/download/?lang='||p_locale||'#'||tok;
 recipient_url:='https://thelaunchera.com/pop-and-peel/cards/receive/?lang='||p_locale||'#'||sh;
 INSERT INTO public.shop_delivery_jobs(order_id) VALUES(oid) ON CONFLICT DO NOTHING;
 UPDATE public.shop_delivery_jobs SET status='processing',attempts=attempts+1,last_attempt_at=now() WHERE order_id=oid AND (status IN ('pending','failed') OR (status='processing' AND last_attempt_at<now()-interval '5 minutes'));
 send_now:=FOUND;
 SELECT status INTO job_status FROM public.shop_delivery_jobs WHERE order_id=oid;
 IF send_now THEN
  payload:=public.pp_render_purchase_email(v_email,p_locale,url,CASE WHEN p_locale='es' THEN 'Tu tarjeta personalizada' ELSE 'Your personalized card' END,'$0.00',NULL,NULL,NULL,NULL,false)::jsonb;
  IF payload->>'html' IS NULL OR position('</body>' IN payload->>'html')=0 THEN RAISE EXCEPTION 'Unavailable'; END IF;
  payload:=jsonb_set(payload,'{html}',to_jsonb(replace(payload->>'html','</body>','<p style="text-align:center"><a href="'||recipient_url||'">'||CASE WHEN p_locale='es' THEN 'Abrir tarjeta del destinatario' ELSE 'Open recipient card' END||'</a></p></body>')));
  payload:=jsonb_set(payload,'{text}',to_jsonb(coalesce(payload->>'text','')||E'\n'||recipient_url));
 END IF;
 RETURN jsonb_build_object('status','ready','order_id',oid,'token',tok,'email',v_email,'locale',p_locale,'send',send_now,'email_status',job_status,'email_payload',payload::text,'recipient_url',recipient_url);
END;
$fn$;
CREATE FUNCTION public.pp_card_test_delivery_failed(p_order uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $fn$
BEGIN
 IF NOT pop_peel_private.pp_card_test_entitled(p_order) THEN RETURN false; END IF;
 UPDATE public.shop_delivery_jobs SET status='failed' WHERE order_id=p_order AND status='processing';
 RETURN FOUND;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_card_test_quote(text,jsonb,integer),public.pp_card_test_redeem(uuid,text,jsonb,integer,text,text),public.pp_card_test_delivery_failed(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_card_test_quote(text,jsonb,integer),public.pp_card_test_redeem(uuid,text,jsonb,integer,text,text),public.pp_card_test_delivery_failed(uuid) TO pp_worker;
COMMIT;
