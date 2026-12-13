BEGIN;

CREATE OR REPLACE FUNCTION public.pp_creative_starter_catalog()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','public','pg_temp'
AS $function$
 SELECT COALESCE(jsonb_agg(jsonb_build_object(
   'product',r.product,'language',r.language,'title',r.title,
   'description',r.description,'category',r.category,'cover_url',r.cover_url
 ) ORDER BY r.product,r.language),'[]'::jsonb)
 FROM public.pp_creative_freebie_resources r
 WHERE r.published IS TRUE AND r.archived IS FALSE
   AND r.access_verified IS TRUE AND r.rights_verified IS TRUE
   AND r.email_template_id IS NOT NULL
$function$;

CREATE OR REPLACE FUNCTION public.pp_creative_starter_claim(
 p_product text,p_language text,p_email text,p_consent boolean,p_fingerprint text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog','public','pg_temp'
AS $function$
DECLARE
 resource public.pp_creative_freebie_resources%ROWTYPE;
 request_row public.pp_creative_freebie_requests%ROWTYPE;
 attempt_id uuid;
 normalized_email text:=lower(btrim(p_email));
 recent_attempt public.pp_creative_freebie_delivery_attempts%ROWTYPE;
BEGIN
 IF p_product IS NULL OR p_product !~ '^[a-z0-9][a-z0-9-]{0,79}$'
    OR p_language NOT IN ('en','es') OR p_email IS NULL OR length(normalized_email)>254
    OR normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    OR p_consent IS NULL OR p_fingerprint IS NULL OR p_fingerprint !~ '^[a-f0-9]{64}$' THEN
  RAISE EXCEPTION 'Invalid claim' USING ERRCODE='22023';
 END IF;
 SELECT * INTO resource FROM public.pp_creative_freebie_resources
 WHERE product=p_product AND language=p_language AND published IS TRUE AND archived IS FALSE
   AND access_verified IS TRUE AND rights_verified IS TRUE AND email_template_id IS NOT NULL;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','unavailable'); END IF;

 PERFORM pg_advisory_xact_lock(hashtextextended('pp-creative:'||p_fingerprint,0));
 IF (SELECT count(*) FROM public.pp_creative_freebie_delivery_attempts WHERE attempted_at>now()-interval '1 minute')>=60
    OR (SELECT count(*) FROM public.pp_creative_freebie_delivery_attempts WHERE request_fingerprint=p_fingerprint AND attempted_at>now()-interval '10 minutes')>=8
    OR (SELECT count(*) FROM public.pp_creative_freebie_delivery_attempts a JOIN public.pp_creative_freebie_requests q ON q.id=a.request_id WHERE q.email=normalized_email AND a.attempted_at>now()-interval '1 hour')>=10 THEN
  RETURN jsonb_build_object('status','limited','retry_after',600);
 END IF;

 SELECT * INTO request_row FROM public.pp_creative_freebie_requests
 WHERE product=p_product AND language=p_language AND email=normalized_email FOR UPDATE;
 IF FOUND AND request_row.delivery_status IN ('accepted','delivered') THEN
  IF p_consent IS TRUE AND request_row.marketing_consent IS NOT TRUE THEN
   SELECT * INTO recent_attempt FROM public.pp_creative_freebie_delivery_attempts
   WHERE request_id=request_row.id AND status IN ('accepted','delivered')
   ORDER BY attempted_at DESC,id DESC LIMIT 1 FOR UPDATE;
   IF FOUND THEN
    UPDATE public.pp_creative_freebie_delivery_attempts SET marketing_consent=true,updated_at=clock_timestamp() WHERE id=recent_attempt.id;
    UPDATE public.pp_creative_freebie_requests SET marketing_consent=true,delivery_status=delivery_status,updated_at=clock_timestamp() WHERE id=request_row.id;
   END IF;
  END IF;
  RETURN jsonb_build_object('status','received');
 END IF;
 IF FOUND AND EXISTS(SELECT 1 FROM public.pp_creative_freebie_delivery_attempts WHERE request_id=request_row.id AND status='processing' AND attempted_at>now()-interval '15 minutes') THEN
  RETURN jsonb_build_object('status','cooldown','retry_after',900);
 END IF;
 IF FOUND AND (SELECT count(*) FROM public.pp_creative_freebie_delivery_attempts WHERE request_id=request_row.id AND attempted_at>now()-interval '24 hours')>=4 THEN
  RETURN jsonb_build_object('status','limited','retry_after',86400);
 END IF;

 IF NOT FOUND THEN
  INSERT INTO public.pp_creative_freebie_requests(product,language,email,marketing_consent,delivery_status,request_fingerprint)
  VALUES(p_product,p_language,normalized_email,p_consent,'processing',p_fingerprint)
  RETURNING * INTO request_row;
 ELSE
  UPDATE public.pp_creative_freebie_requests SET marketing_consent=marketing_consent OR p_consent,
    delivery_status='processing',provider_message_id=NULL,request_fingerprint=p_fingerprint,updated_at=clock_timestamp()
  WHERE id=request_row.id RETURNING * INTO request_row;
 END IF;
 INSERT INTO public.pp_creative_freebie_delivery_attempts(request_id,request_fingerprint,status,marketing_consent)
 VALUES(request_row.id,p_fingerprint,'processing',p_consent) RETURNING id INTO attempt_id;
 RETURN jsonb_build_object('status','claimed','id',attempt_id,'title',resource.title,
   'source_url',resource.source_url,'cover_url',resource.cover_url,'email_template_id',resource.email_template_id);
END
$function$;

CREATE OR REPLACE FUNCTION public.pp_creative_starter_mark(p_attempt uuid,p_status text,p_provider text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog','public','pg_temp'
AS $function$
DECLARE a public.pp_creative_freebie_delivery_attempts%ROWTYPE;
BEGIN
 IF p_attempt IS NULL OR p_status NOT IN ('accepted','failed','unknown')
    OR (p_status='accepted' AND (p_provider IS NULL OR p_provider !~ '^[A-Za-z0-9_-]{8,128}$'))
    OR (p_status<>'accepted' AND p_provider IS NOT NULL) THEN
  RAISE EXCEPTION 'Invalid receipt' USING ERRCODE='22023';
 END IF;
 SELECT * INTO a FROM public.pp_creative_freebie_delivery_attempts WHERE id=p_attempt FOR UPDATE;
 IF NOT FOUND OR a.status<>'processing' THEN RETURN false; END IF;
 UPDATE public.pp_creative_freebie_delivery_attempts SET status=p_status,provider_message_id=p_provider,updated_at=clock_timestamp() WHERE id=a.id;
 UPDATE public.pp_creative_freebie_requests SET
  delivery_status=CASE WHEN delivery_status IN ('accepted','delivered') THEN delivery_status ELSE p_status END,
  provider_message_id=CASE WHEN delivery_status IN ('accepted','delivered') THEN provider_message_id ELSE p_provider END,
  updated_at=clock_timestamp()
 WHERE id=a.request_id;
 RETURN true;
END
$function$;

CREATE OR REPLACE FUNCTION public.pp_studio_marketing_settings_read(p_subject uuid,p_key text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','public','pg_temp'
AS $function$
DECLARE result jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_key IS NOT NULL AND p_key !~ '^(pop_peel_(email_(campaign|strategy)|promo_email_campaign|sticker_drop_campaign|resend_template_art_pop-peel-postpurchase-day(1|7)-(en|es)|((buyer_|creative_)?email_draft_(0|1|3|6|10)_(en|es))|promo_email_draft_(14|18|23|30)_(en|es)))$' THEN
  RAISE EXCEPTION 'Invalid setting' USING ERRCODE='22023';
 END IF;
 IF p_key IS NOT NULL THEN SELECT value INTO result FROM public.studio_settings WHERE key=p_key; RETURN result; END IF;
 SELECT COALESCE(jsonb_agg(jsonb_build_object('key',s.key,'value',s.value) ORDER BY s.key),'[]'::jsonb) INTO result
 FROM public.studio_settings s WHERE s.key ~ '^(pop_peel_(email_(campaign|strategy)|promo_email_campaign|sticker_drop_campaign|resend_template_art_pop-peel-postpurchase-day(1|7)-(en|es)|((buyer_|creative_)?email_draft_(0|1|3|6|10)_(en|es))|promo_email_draft_(14|18|23|30)_(en|es)))$';
 RETURN result;
END
$function$;

CREATE OR REPLACE FUNCTION public.pp_studio_marketing_setting_write(p_subject uuid,p_key text,p_expected jsonb,p_value jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog','public','pg_temp'
AS $function$
DECLARE current_value jsonb; found_row boolean;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_key IS NULL OR p_key !~ '^(pop_peel_(email_(campaign|strategy)|promo_email_campaign|sticker_drop_campaign|resend_template_art_pop-peel-postpurchase-day(1|7)-(en|es)|((buyer_|creative_)?email_draft_(0|1|3|6|10)_(en|es))|promo_email_draft_(14|18|23|30)_(en|es)))$'
    OR jsonb_typeof(p_value) IS DISTINCT FROM 'object' OR octet_length(p_value::text)>30000 THEN
  RAISE EXCEPTION 'Invalid setting' USING ERRCODE='22023';
 END IF;
 SELECT value,true INTO current_value,found_row FROM public.studio_settings WHERE key=p_key FOR UPDATE;
 IF COALESCE(found_row,false) THEN
  IF current_value IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Setting changed; reload' USING ERRCODE='40001'; END IF;
 ELSE
  IF p_expected IS NOT NULL THEN RAISE EXCEPTION 'Setting changed; reload' USING ERRCODE='40001'; END IF;
 END IF;
 IF p_key LIKE 'pop_peel_resend_template_art_%' AND (
    p_value->>'alias' IS DISTINCT FROM substring(p_key from 30)
    OR p_value->>'status' IS DISTINCT FROM 'published'
    OR COALESCE(p_value->>'image_url','') !~ '^https://pop-peel-previews[.]thelaunchera[.]workers[.]dev/marketing/email/[a-f0-9]{64}[.]png$') THEN
  RAISE EXCEPTION 'Invalid template art' USING ERRCODE='22023';
 END IF;
 IF p_key IN ('pop_peel_email_campaign','pop_peel_promo_email_campaign','pop_peel_sticker_drop_campaign')
    AND p_value->>'send_enabled'='true' AND p_value->>'status'<>'active' THEN
  RAISE EXCEPTION 'Invalid campaign state' USING ERRCODE='22023';
 END IF;
 INSERT INTO public.studio_settings(key,value) VALUES(p_key,p_value)
 ON CONFLICT(key) DO UPDATE SET value=excluded.value;
 RETURN p_value;
END
$function$;

REVOKE ALL ON FUNCTION public.pp_creative_starter_catalog() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_creative_starter_claim(text,text,text,boolean,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_creative_starter_mark(uuid,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_marketing_settings_read(uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_marketing_setting_write(uuid,text,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_creative_starter_catalog() TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_creative_starter_claim(text,text,text,boolean,text) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_creative_starter_mark(uuid,text,text) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_marketing_settings_read(uuid,text) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_marketing_setting_write(uuid,text,jsonb,jsonb) TO pp_worker;

COMMIT;
