-- Existing production functions only. Three requests per email/resource in a rolling 24 hours; preserve cooldown and successful deduplication.
BEGIN;
CREATE OR REPLACE FUNCTION public.shop_request_mini_access(p_email text, p_language text, p_consent boolean, p_hash text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare new_id uuid;
begin
 perform pg_advisory_xact_lock(684271903);
 if exists(select 1 from public.shop_mini_planner_access where email=p_email and requested_at>now()-interval '10 minutes' and delivery_state in ('pending','sent')) then return null; end if;
 if (select count(*) from public.shop_mini_planner_access where email=p_email and requested_at>now()-interval '24 hours')>=3 then return null; end if;
 if (select count(*) from public.shop_mini_planner_access where requested_at>now()-interval '1 hour')>=100 then return null; end if;
 insert into public.shop_mini_planner_access(email,language,marketing_consent,activation_hash) values(p_email,p_language,p_consent,p_hash) returning id into new_id;
 return new_id;
end;$function$
;
CREATE OR REPLACE FUNCTION public.pp_creative_starter_claim(p_product text, p_language text, p_email text, p_consent boolean, p_fingerprint text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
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

 PERFORM pg_advisory_xact_lock(hashtextextended('pp-creative-email:'||normalized_email||':'||p_product||':'||p_language,0));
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
 IF FOUND AND (SELECT count(*) FROM public.pp_creative_freebie_delivery_attempts WHERE request_id=request_row.id AND attempted_at>now()-interval '24 hours')>=3 THEN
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
$function$
;
COMMIT;
