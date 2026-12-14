-- Persistent, revocable planner-device sessions on the existing Neon project.
-- Raw purchase proofs, device cookies and access tokens are never stored.
BEGIN;

CREATE TABLE IF NOT EXISTS public.pp_planner_device_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 grant_id uuid NOT NULL REFERENCES public.pp_planner_engine_grants(id) ON DELETE CASCADE,
 session_hash text NOT NULL UNIQUE CHECK (session_hash ~ '^[a-f0-9]{64}$'),
 access_token_hash text NOT NULL UNIQUE CHECK (access_token_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz NOT NULL DEFAULT now(),
 last_seen_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL CHECK (expires_at>created_at),
 revoked_at timestamptz
);

CREATE INDEX IF NOT EXISTS pp_planner_device_sessions_grant_active_idx
 ON public.pp_planner_device_sessions(grant_id, last_seen_at DESC)
 WHERE revoked_at IS NULL;

ALTER TABLE public.pp_planner_device_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pp_planner_device_sessions FROM PUBLIC,pp_worker,anon,authenticated;

-- Preserve paid and owner-authorized planner-test entitlements while accepting
-- short in-memory access tokens backed by an active, hashed device session.
CREATE OR REPLACE FUNCTION public.pp_planner_engine_authorized_grant(p_token text,p_edition text,p_version text)
 RETURNS uuid LANGUAGE plpgsql VOLATILE SET search_path TO 'pg_catalog','pg_temp' AS $fn$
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
 RETURN v_id;
 END $fn$;

CREATE OR REPLACE FUNCTION public.pp_planner_device_session_issue(
 p_purchase_token text,p_edition text,p_version text,p_session_hash text,p_access_hash text)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE v_grant uuid; v_expires timestamptz:=now()+interval '180 days';
 BEGIN
 IF p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$'
 OR p_access_hash IS NULL OR p_access_hash !~ '^[a-f0-9]{64}$' THEN RETURN NULL; END IF;
 PERFORM public.pp_planner_engine_claim(p_purchase_token,p_edition,p_version);
 v_grant:=public.pp_planner_engine_authorized_grant(p_purchase_token,p_edition,p_version);
 IF v_grant IS NULL THEN RETURN NULL; END IF;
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
 END $fn$;

CREATE OR REPLACE FUNCTION public.pp_planner_device_session_resume(
 p_session_hash text,p_access_hash text,p_edition text,p_version text)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE v_session uuid; v_expires timestamptz:=now()+interval '180 days';
 BEGIN
 IF p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$'
 OR p_access_hash IS NULL OR p_access_hash !~ '^[a-f0-9]{64}$'
 OR p_edition NOT IN ('everyday','wellness','creative','money') OR p_version IS DISTINCT FROM '2027.1' THEN RETURN NULL; END IF;
 SELECT s.id INTO v_session FROM public.pp_planner_device_sessions s
 JOIN public.pp_planner_engine_grants g ON g.id=s.grant_id
 JOIN public.orders o ON o.id=g.order_id
 JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 JOIN public.shop_order_planners p ON p.order_id=o.id AND p.edition=g.edition
 WHERE s.session_hash=p_session_hash AND s.access_token_hash=p_access_hash
 AND s.revoked_at IS NULL AND s.expires_at>now() AND g.revoked_at IS NULL
 AND g.edition=p_edition AND g.version=p_version AND p.format='full'
 AND o.is_test=false AND o.status IN ('paid','fulfilled')
 AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_planner_test_entitled(o.id))
 AND a.access_revoked_at IS NULL
 FOR UPDATE OF s;
 IF v_session IS NULL THEN RETURN NULL; END IF;
 UPDATE public.pp_planner_device_sessions SET last_seen_at=now(),expires_at=v_expires WHERE id=v_session;
 RETURN jsonb_build_object('edition',p_edition,'version',p_version,'expires_at',v_expires);
 END $fn$;

CREATE OR REPLACE FUNCTION public.pp_planner_device_session_revoke(
 p_session_hash text,p_edition text,p_version text)
 RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 BEGIN
 IF p_session_hash IS NULL OR p_session_hash !~ '^[a-f0-9]{64}$'
 OR p_edition NOT IN ('everyday','wellness','creative','money') OR p_version IS DISTINCT FROM '2027.1' THEN RETURN false; END IF;
 UPDATE public.pp_planner_device_sessions s SET revoked_at=coalesce(revoked_at,now())
 FROM public.pp_planner_engine_grants g
 WHERE s.grant_id=g.id AND s.session_hash=p_session_hash AND g.edition=p_edition AND g.version=p_version;
 RETURN FOUND;
 END $fn$;

REVOKE ALL ON FUNCTION
 public.pp_planner_device_session_issue(text,text,text,text,text),
 public.pp_planner_device_session_resume(text,text,text,text),
 public.pp_planner_device_session_revoke(text,text,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION
 public.pp_planner_device_session_issue(text,text,text,text,text),
 public.pp_planner_device_session_resume(text,text,text,text),
 public.pp_planner_device_session_revoke(text,text,text)
 TO pp_worker;

COMMIT;
