-- Candidate: apply only after isolated QA and Worker release. Existing proof hashes, grants and sessions remain unchanged.
BEGIN;
CREATE TABLE public.pp_everyday_recovery_attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email_fingerprint text NOT NULL CHECK(email_fingerprint ~ '^[0-9a-f]{64}$'),
 ip_fingerprint text NOT NULL CHECK(ip_fingerprint ~ '^[0-9a-f]{64}$'),
 attempted_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'no_match' CHECK(status IN ('no_match','processing','accepted','failed','unknown')),
 provider_id text
);
CREATE INDEX pp_everyday_recovery_email_idx ON public.pp_everyday_recovery_attempts(email_fingerprint,attempted_at);
CREATE INDEX pp_everyday_recovery_ip_idx ON public.pp_everyday_recovery_attempts(ip_fingerprint,attempted_at);
CREATE INDEX pp_everyday_recovery_time_idx ON public.pp_everyday_recovery_attempts(attempted_at);
ALTER TABLE public.pp_everyday_recovery_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pp_everyday_recovery_attempts FROM PUBLIC,anon,authenticated,pp_worker;
CREATE FUNCTION public.pp_everyday_recovery_request(p_email text,p_email_fp text,p_ip_fp text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE attempt uuid; candidate record; proof text; delivery_key bytea; matches jsonb:='[]'::jsonb;
BEGIN
 IF p_email IS NULL OR length(p_email)>254 OR p_email<>lower(btrim(p_email)) OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
 OR p_email_fp IS NULL OR p_email_fp !~ '^[0-9a-f]{64}$' OR p_ip_fp IS NULL OR p_ip_fp !~ '^[0-9a-f]{64}$' THEN RETURN NULL; END IF;
 -- Serializes all reservations, including unrelated emails from the same IP.
 PERFORM pg_advisory_xact_lock(hashtextextended('pp_everyday_recovery:v1',0));
 IF (SELECT count(*) FROM public.pp_everyday_recovery_attempts WHERE attempted_at>now()-interval '1 hour')>=100
 OR (SELECT count(*) FROM public.pp_everyday_recovery_attempts WHERE ip_fingerprint=p_ip_fp AND attempted_at>now()-interval '1 hour')>=12
 OR (SELECT count(*) FROM public.pp_everyday_recovery_attempts WHERE email_fingerprint=p_email_fp AND attempted_at>now()-interval '24 hours')>=3
 OR EXISTS(SELECT 1 FROM public.pp_everyday_recovery_attempts WHERE email_fingerprint=p_email_fp AND attempted_at>now()-interval '5 minutes') THEN RETURN NULL; END IF;
 INSERT INTO public.pp_everyday_recovery_attempts(email_fingerprint,ip_fingerprint) VALUES(p_email_fp,p_ip_fp) RETURNING id INTO attempt;
 SELECT secret INTO delivery_key FROM pop_peel_private.delivery_key WHERE singleton;
 IF delivery_key IS NULL THEN RETURN NULL; END IF;
 FOR candidate IN
 SELECT o.id,a.checkout_email,a.access_token_hash,coalesce(o.created_at,now()) AS purchased_at
 FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 JOIN public.shop_order_planners p ON p.order_id=o.id AND p.edition='everyday' AND p.format='full'
 JOIN public.pp_planner_order_versions v ON v.order_id=o.id AND v.edition=p.edition AND v.version='2027.1'
 WHERE lower(btrim(a.checkout_email))=p_email AND o.status IN ('paid','fulfilled') AND NOT o.is_test
 AND a.payment_confirmed_at IS NOT NULL AND a.access_revoked_at IS NULL
 AND NOT EXISTS(SELECT 1 FROM public.pp_planner_engine_grants g WHERE g.order_id=o.id AND g.edition='everyday' AND g.version='2027.1' AND g.revoked_at IS NOT NULL)
 ORDER BY o.created_at DESC,o.id LIMIT 10
 LOOP
  proof:=rtrim(translate(encode(extensions.hmac(convert_to('pop-peel-make-v1:'||candidate.id::text,'UTF8'),delivery_key,'sha256'),'base64'),'+/','-_'),'=');
  IF candidate.access_token_hash=encode(extensions.digest(convert_to(proof,'UTF8'),'sha256'),'hex') THEN
   matches:=matches||jsonb_build_array(jsonb_build_object('proof',proof,'date',to_char(candidate.purchased_at AT TIME ZONE 'UTC','YYYY-MM-DD')));
  END IF;
 END LOOP;
 IF jsonb_array_length(matches)=0 THEN RETURN NULL; END IF;
 UPDATE public.pp_everyday_recovery_attempts SET status='processing' WHERE id=attempt;
 RETURN jsonb_build_object('attempt_id',attempt,'links',matches);
END $fn$;
REVOKE ALL ON FUNCTION public.pp_everyday_recovery_request(text,text,text) FROM PUBLIC,anon,authenticated,pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_everyday_recovery_request(text,text,text) TO pp_worker;
CREATE FUNCTION public.pp_everyday_recovery_mark(p_attempt uuid,p_status text,p_provider text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
BEGIN
 IF p_status IS NULL OR p_status NOT IN ('accepted','failed','unknown') OR (p_status='accepted' AND (p_provider IS NULL OR p_provider !~ '^[A-Za-z0-9_-]{8,128}$')) THEN RETURN false; END IF;
 UPDATE public.pp_everyday_recovery_attempts SET status=p_status,provider_id=CASE WHEN p_status='accepted' THEN p_provider END WHERE id=p_attempt AND status='processing';
 RETURN FOUND;
END $fn$;
REVOKE ALL ON FUNCTION public.pp_everyday_recovery_mark(uuid,text,text) FROM PUBLIC,anon,authenticated,pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_everyday_recovery_mark(uuid,text,text) TO pp_worker;
CREATE FUNCTION public.pp_everyday_recovery_settings_set(p_template text,p_expected jsonb,p_copy jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $settings$
DECLARE v jsonb; k text; item text;
BEGIN
 IF p_template IS NULL OR p_template NOT IN ('everyday-recovery-en','everyday-recovery-es') OR jsonb_typeof(p_copy) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid template' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(p_copy))<>4 THEN RAISE EXCEPTION 'Invalid copy' USING ERRCODE='22023'; END IF;
 FOREACH k IN ARRAY ARRAY['heading','copy','cta','reminder'] LOOP
  item:=p_copy->>k;
  IF jsonb_typeof(p_copy->k) IS DISTINCT FROM 'string' OR length(btrim(coalesce(item,'')))<1 OR length(item)>(CASE k WHEN 'heading' THEN 100 WHEN 'cta' THEN 60 ELSE 600 END) THEN RAISE EXCEPTION 'Invalid text' USING ERRCODE='22023'; END IF;
 END LOOP;
 INSERT INTO public.studio_settings(key,value) VALUES('pp_email_visuals_'||p_template,'{}'::jsonb) ON CONFLICT(key) DO NOTHING;
 SELECT value INTO v FROM public.studio_settings WHERE key='pp_email_visuals_'||p_template FOR UPDATE;
 IF v->'welcome_copy' IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'Setting changed' USING ERRCODE='40001'; END IF;
 UPDATE public.studio_settings SET value=v||jsonb_build_object('welcome_copy',p_copy) WHERE key='pp_email_visuals_'||p_template;
 RETURN p_copy;
END $settings$;
REVOKE ALL ON FUNCTION public.pp_everyday_recovery_settings_set(text,jsonb,jsonb) FROM PUBLIC,anon,authenticated,pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_everyday_recovery_settings_set(text,jsonb,jsonb) TO pp_worker;
COMMIT;
