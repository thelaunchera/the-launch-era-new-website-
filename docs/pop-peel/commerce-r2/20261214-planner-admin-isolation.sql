-- Separate Studio admin workspaces from commercial entitlements. Existing grant IDs and data remain intact.
BEGIN;
ALTER TABLE public.pp_planner_engine_grants ADD COLUMN admin_subject uuid;
ALTER TABLE public.pp_planner_engine_grants ALTER COLUMN order_id DROP NOT NULL;
ALTER TABLE public.pp_planner_engine_grants ADD CONSTRAINT pp_planner_grant_exactly_one_owner CHECK ((order_id IS NOT NULL) <> (admin_subject IS NOT NULL));
CREATE UNIQUE INDEX pp_planner_admin_grant_unique ON public.pp_planner_engine_grants(admin_subject,edition,version) WHERE admin_subject IS NOT NULL;
CREATE TABLE public.pp_planner_admin_sessions (
 access_hash text PRIMARY KEY CHECK (access_hash ~ '^[a-f0-9]{64}$'),
 grant_id uuid NOT NULL REFERENCES public.pp_planner_engine_grants(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL CHECK (expires_at>created_at)
);
CREATE INDEX pp_planner_admin_sessions_grant_idx ON public.pp_planner_admin_sessions(grant_id,expires_at);
ALTER TABLE public.pp_planner_admin_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pp_planner_admin_sessions FROM PUBLIC,pp_worker,anon,authenticated;
CREATE FUNCTION public.pp_planner_admin_authorized_grant(p_hash text,p_edition text,p_version text)
 RETURNS uuid LANGUAGE plpgsql VOLATILE SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE v_grant uuid;
 BEGIN
 SELECT g.id INTO v_grant FROM public.pp_planner_admin_sessions s
 JOIN public.pp_planner_engine_grants g ON g.id=s.grant_id
 WHERE s.access_hash=p_hash AND s.expires_at>now() AND g.revoked_at IS NULL
 AND g.order_id IS NULL AND g.admin_subject IS NOT NULL
 AND g.edition=p_edition AND g.version=p_version
 AND public.pp_studio_neon_admin_allowed(g.admin_subject)
 FOR SHARE OF s,g;
 RETURN v_grant;
 END $fn$;
CREATE FUNCTION public.pp_planner_admin_session_issue(p_subject uuid,p_edition text,p_version text,p_hash text)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE v_grant uuid; v_expires timestamptz:=now()+interval '8 hours';
 BEGIN
 IF p_subject IS NULL OR p_edition IS NULL OR p_edition NOT IN ('everyday','wellness','creative','money')
 OR p_version IS DISTINCT FROM '2027.1' OR p_hash IS NULL OR p_hash !~ '^[a-f0-9]{64}$'
 OR NOT public.pp_studio_neon_admin_allowed(p_subject) THEN RETURN NULL; END IF;
 INSERT INTO public.pp_planner_engine_grants(admin_subject,edition,version)
 VALUES(p_subject,p_edition,p_version)
 ON CONFLICT(admin_subject,edition,version) WHERE admin_subject IS NOT NULL DO NOTHING;
 SELECT g.id INTO v_grant FROM public.pp_planner_engine_grants g
 WHERE g.admin_subject=p_subject AND g.order_id IS NULL AND g.edition=p_edition AND g.version=p_version
 AND g.revoked_at IS NULL FOR SHARE;
 IF v_grant IS NULL THEN RETURN NULL; END IF;
 INSERT INTO public.pp_planner_admin_sessions(access_hash,grant_id,expires_at) VALUES(p_hash,v_grant,v_expires);
 RETURN jsonb_build_object('edition',p_edition,'version',p_version,'expires_at',v_expires);
 EXCEPTION WHEN unique_violation THEN RETURN NULL;
 END $fn$;
REVOKE ALL ON FUNCTION public.pp_planner_admin_authorized_grant(text,text,text),public.pp_planner_admin_session_issue(uuid,text,text,text) FROM PUBLIC,anon,authenticated,pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_planner_admin_session_issue(uuid,text,text,text) TO pp_worker;
CREATE OR REPLACE FUNCTION public.pp_planner_engine_authorized_grant(p_token text, p_edition text, p_version text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 DECLARE v_id uuid; v_hash text;
 BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_edition IS NULL
 OR p_edition NOT IN ('everyday','wellness','creative','money') OR p_version IS DISTINCT FROM '2027.1' THEN RETURN NULL; END IF;
 v_hash:=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 SELECT g.id INTO v_id FROM public.pp_planner_engine_grants g
 JOIN public.orders o ON o.id=g.order_id
 JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 JOIN public.shop_order_planners p ON p.order_id=o.id AND p.edition=g.edition
 WHERE o.is_test=false AND o.status IN ('paid','fulfilled')
 AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_planner_test_entitled(o.id))
 AND a.access_revoked_at IS NULL AND a.access_token_hash=v_hash
 AND p.format='full' AND g.edition=p_edition AND g.version=p_version AND g.revoked_at IS NULL
 FOR SHARE OF g,o,a,p;
 IF v_id IS NOT NULL THEN RETURN v_id; END IF;
 SELECT g.id INTO v_id FROM public.pp_planner_device_sessions s
 JOIN public.pp_planner_engine_grants g ON g.id=s.grant_id
 JOIN public.orders o ON o.id=g.order_id
 JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 JOIN public.shop_order_planners p ON p.order_id=o.id AND p.edition=g.edition
 WHERE s.access_token_hash=v_hash AND s.revoked_at IS NULL AND s.expires_at>now()
 AND o.is_test=false AND o.status IN ('paid','fulfilled')
 AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_planner_test_entitled(o.id))
 AND a.access_revoked_at IS NULL AND p.format='full'
 AND g.edition=p_edition AND g.version=p_version AND g.revoked_at IS NULL
 FOR SHARE OF s,g,o,a,p;
 IF v_id IS NOT NULL THEN RETURN v_id; END IF;
 RETURN public.pp_planner_admin_authorized_grant(v_hash,p_edition,p_version);
 END $function$;
CREATE OR REPLACE FUNCTION public.pp_planner_engine_claim(p_token text, p_edition text, p_version text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 DECLARE v_order uuid; v_expected integer; v_count integer; v_grant uuid;
 BEGIN
  IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_version IS DISTINCT FROM '2027.1' THEN RETURN NULL; END IF;
  v_expected:=CASE p_edition WHEN 'everyday' THEN 30 WHEN 'wellness' THEN 35 WHEN 'creative' THEN 30 WHEN 'money' THEN 32 ELSE NULL END;
  IF v_expected IS NULL THEN RETURN NULL; END IF;
  -- An already authorized device or Studio workspace has its own token hash.
  -- Do not confuse that credential with the original purchase proof.
  v_grant:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
  IF v_grant IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.pp_planner_engine_grants g WHERE g.id=v_grant
    AND (g.admin_subject IS NOT NULL OR EXISTS (
      SELECT 1 FROM public.pp_planner_order_versions v
      WHERE v.order_id=g.order_id AND v.edition=g.edition AND v.version=g.version))
  ) THEN
    SELECT count(*) INTO v_count FROM public.pp_planner_included_verified(p_edition,p_version);
    IF v_count<>v_expected THEN RETURN NULL; END IF;
    RETURN public.pp_planner_engine_read(p_token,p_edition,p_version);
  END IF;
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
CREATE OR REPLACE FUNCTION public.pp_planner_device_session_issue(p_purchase_token text, p_edition text, p_version text, p_session_hash text, p_access_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 DECLARE v_grant uuid; v_expires timestamptz:=now()+interval '180 days';
 BEGIN
 IF p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$'
 OR p_access_hash IS NULL OR p_access_hash !~ '^[a-f0-9]{64}$' THEN RETURN NULL; END IF;
 PERFORM public.pp_planner_engine_claim(p_purchase_token,p_edition,p_version);
 v_grant:=public.pp_planner_engine_authorized_grant(p_purchase_token,p_edition,p_version);
 IF v_grant IS NULL OR NOT EXISTS (
   SELECT 1 FROM public.pp_planner_engine_grants g
   JOIN public.shop_checkout_attempts a ON a.order_id=g.order_id
   WHERE g.id=v_grant AND g.admin_subject IS NULL
   AND a.access_token_hash=encode(extensions.digest(convert_to(p_purchase_token,'UTF8'),'sha256'),'hex')
   AND a.access_revoked_at IS NULL
 ) THEN RETURN NULL; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_grant::text,0));
 INSERT INTO public.pp_planner_device_sessions(grant_id,session_hash,access_token_hash,expires_at)
 VALUES(v_grant,p_session_hash,p_access_hash,v_expires);
 -- Keep a bounded set of devices without invalidating a recent phone or tablet.
 UPDATE public.pp_planner_device_sessions SET revoked_at=now()
 WHERE id IN (
  SELECT id FROM public.pp_planner_device_sessions
  WHERE grant_id=v_grant AND revoked_at IS NULL
  ORDER BY last_seen_at DESC,id DESC OFFSET 8
 );
 RETURN jsonb_build_object('edition',p_edition,'version',p_version,'expires_at',v_expires);
 EXCEPTION WHEN unique_violation THEN RETURN NULL;
 END $function$;
COMMIT;
