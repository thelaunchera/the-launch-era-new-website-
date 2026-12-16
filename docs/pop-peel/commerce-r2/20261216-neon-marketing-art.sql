-- Preserve existing marketing write gates; allow immutable canonical R2 art in existing published-template metadata.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_studio_marketing_setting_write(p_subject uuid, p_key text, p_expected jsonb, p_value jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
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
    OR COALESCE(p_value->>'image_url','') !~ '^https://(pop-peel-previews[.]thelaunchera[.]workers[.]dev/marketing/email/|downloads[.]thelaunchera[.]com/email-visuals/file/)[a-f0-9]{64}[.]png$') THEN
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
$function$
;
REVOKE ALL ON FUNCTION public.pp_studio_marketing_setting_write(uuid,text,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_marketing_setting_write(uuid,text,jsonb,jsonb) TO pp_worker;
COMMIT;
