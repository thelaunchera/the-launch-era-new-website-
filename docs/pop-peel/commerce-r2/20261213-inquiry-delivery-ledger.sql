BEGIN;
-- Additive, dormant until an authorized Worker route is certified.
CREATE TABLE public.pp_inquiry_delivery_attempts (
 id uuid PRIMARY KEY,
 inquiry_id uuid NOT NULL REFERENCES public.inquiries(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL,
 mode text NOT NULL CHECK(mode IN ('reply','follow_up')),
 fingerprint text NOT NULL CHECK(fingerprint ~ '^[a-f0-9]{64}$'),
 state text NOT NULL DEFAULT 'reserved' CHECK(state IN ('reserved','accepted','unknown','rejected')),
 provider_id text UNIQUE CHECK(provider_id IS NULL OR provider_id ~ '^[A-Za-z0-9_-]{8,128}$'),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 resolved_at timestamptz,
 CHECK((state='accepted')=(provider_id IS NOT NULL))
);
ALTER TABLE public.pp_inquiry_delivery_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pp_inquiry_delivery_attempts FROM PUBLIC,pp_worker;
CREATE UNIQUE INDEX pp_inquiry_delivery_active_fingerprint ON public.pp_inquiry_delivery_attempts(inquiry_id,mode,fingerprint) WHERE state IN ('reserved','unknown','accepted');
CREATE FUNCTION public.pp_inquiry_delivery_reserve(p_actor uuid,p_id uuid,p_inquiry uuid,p_mode text,p_fingerprint text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,public,pg_temp AS $$
DECLARE v public.pp_inquiry_delivery_attempts%ROWTYPE; i public.inquiries%ROWTYPE;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_actor) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_id IS NULL OR p_mode IS NULL OR p_mode NOT IN ('reply','follow_up') OR p_fingerprint IS NULL OR p_fingerprint !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'invalid request' USING ERRCODE='22023'; END IF;
 SELECT * INTO i FROM public.inquiries WHERE id=p_inquiry FOR UPDATE;
 IF NOT FOUND OR i.status='closed' THEN RAISE EXCEPTION 'inquiry unavailable' USING ERRCODE='22023'; END IF;
 SELECT * INTO v FROM public.pp_inquiry_delivery_attempts WHERE id=p_id;
 IF FOUND THEN
  IF v.actor_id<>p_actor OR v.inquiry_id<>p_inquiry OR v.mode<>p_mode OR v.fingerprint<>p_fingerprint THEN RAISE EXCEPTION 'request conflict' USING ERRCODE='22023'; END IF;
  RETURN jsonb_build_object('claimed',false,'id',v.id,'state',v.state);
 END IF;
 SELECT * INTO v FROM public.pp_inquiry_delivery_attempts WHERE inquiry_id=p_inquiry AND (state IN ('reserved','unknown') OR (mode=p_mode AND fingerprint=p_fingerprint AND state='accepted')) ORDER BY created_at DESC LIMIT 1;
 IF FOUND THEN RETURN jsonb_build_object('claimed',false,'id',v.id,'state',v.state); END IF;
 INSERT INTO public.pp_inquiry_delivery_attempts(id,inquiry_id,actor_id,mode,fingerprint) VALUES(p_id,p_inquiry,p_actor,p_mode,p_fingerprint);
 RETURN jsonb_build_object('claimed',true,'id',p_id,'state','reserved','recipient',i.email);
END $$;
CREATE FUNCTION public.pp_inquiry_delivery_resolve(p_actor uuid,p_id uuid,p_state text,p_provider text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,public,pg_temp AS $$
DECLARE v public.pp_inquiry_delivery_attempts%ROWTYPE;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_actor) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_state IS NULL OR p_state NOT IN ('accepted','unknown','rejected') OR (p_state='accepted' AND (p_provider IS NULL OR p_provider !~ '^[A-Za-z0-9_-]{8,128}$')) OR (p_state<>'accepted' AND p_provider IS NOT NULL) THEN RAISE EXCEPTION 'invalid result' USING ERRCODE='22023'; END IF;
 SELECT * INTO v FROM public.pp_inquiry_delivery_attempts WHERE id=p_id AND actor_id=p_actor FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'unavailable' USING ERRCODE='22023'; END IF;
 IF v.state=p_state AND v.provider_id IS NOT DISTINCT FROM p_provider THEN RETURN jsonb_build_object('ok',true,'state',v.state); END IF;
 IF v.state<>'reserved' THEN RAISE EXCEPTION 'already resolved' USING ERRCODE='22023'; END IF;
 UPDATE public.pp_inquiry_delivery_attempts SET state=p_state,provider_id=p_provider,resolved_at=clock_timestamp() WHERE id=p_id;
 IF p_state='accepted' THEN UPDATE public.inquiries SET last_response_at=clock_timestamp(),status=CASE WHEN status='closed' THEN status ELSE 'replied' END WHERE id=v.inquiry_id; END IF;
 RETURN jsonb_build_object('ok',true,'state',p_state);
END $$;
REVOKE ALL ON FUNCTION public.pp_inquiry_delivery_reserve(uuid,uuid,uuid,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_inquiry_delivery_resolve(uuid,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_inquiry_delivery_reserve(uuid,uuid,uuid,text,text) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_inquiry_delivery_resolve(uuid,uuid,text,text) TO pp_worker;
COMMIT;
