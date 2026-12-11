-- Candidate only. All releases initialize as legacy; no existing orders are backfilled.
BEGIN;
CREATE TABLE public.pp_planner_release_versions (
 edition text PRIMARY KEY CHECK(edition IN ('everyday','wellness','creative','money')),
 active_version text NOT NULL CHECK(active_version IN ('legacy','2027.1'))
);
INSERT INTO public.pp_planner_release_versions(edition,active_version)
 SELECT e,'legacy' FROM unnest(ARRAY['everyday','wellness','creative','money']) e;
CREATE TABLE public.pp_planner_order_versions (
 order_id uuid NOT NULL,
 edition text NOT NULL CHECK(edition IN ('everyday','wellness','creative','money')),
 version text NOT NULL CHECK(version='2027.1'),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(order_id,edition),
 FOREIGN KEY(order_id,edition) REFERENCES public.shop_order_planners(order_id,edition) ON DELETE CASCADE
);
ALTER TABLE public.pp_planner_release_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pp_planner_order_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pp_planner_release_versions,public.pp_planner_order_versions FROM PUBLIC,pp_worker,anon,authenticated;
CREATE FUNCTION public.pp_planner_snapshot_release()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE v text;
 BEGIN
  IF NEW.format<>'full' OR NEW.edition NOT IN ('everyday','wellness','creative','money') THEN RETURN NEW; END IF;
  SELECT active_version INTO v FROM public.pp_planner_release_versions WHERE edition=NEW.edition FOR SHARE;
  IF v='2027.1' THEN
   INSERT INTO public.pp_planner_order_versions(order_id,edition,version) VALUES(NEW.order_id,NEW.edition,v)
   ON CONFLICT(order_id,edition) DO NOTHING;
  END IF;
  RETURN NEW;
 END $fn$;
REVOKE ALL ON FUNCTION public.pp_planner_snapshot_release() FROM PUBLIC,pp_worker,anon,authenticated;
CREATE TRIGGER pp_planner_snapshot_release AFTER INSERT ON public.shop_order_planners FOR EACH ROW EXECUTE FUNCTION public.pp_planner_snapshot_release();
CREATE OR REPLACE FUNCTION public.pp_planner_engine_claim(p_token text,p_edition text,p_version text)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE v_order uuid; v_expected integer; v_count integer;
 BEGIN
  IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_version IS DISTINCT FROM '2027.1' THEN RETURN NULL; END IF;
  v_expected:=CASE p_edition WHEN 'everyday' THEN 30 WHEN 'wellness' THEN 35 WHEN 'creative' THEN 30 WHEN 'money' THEN 32 ELSE NULL END;
  IF v_expected IS NULL THEN RETURN NULL; END IF;
  SELECT o.id INTO v_order
  FROM public.orders o
  JOIN public.shop_checkout_attempts a ON a.order_id=o.id
  JOIN public.shop_order_planners p ON p.order_id=o.id AND p.edition=p_edition
  JOIN public.pp_planner_order_versions v ON v.order_id=p.order_id AND v.edition=p.edition AND v.version=p_version
  WHERE o.is_test=false AND o.status IN ('paid','fulfilled')
   AND a.payment_confirmed_at IS NOT NULL AND a.access_revoked_at IS NULL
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
 END $fn$;
REVOKE ALL ON FUNCTION public.pp_planner_engine_claim(text,text,text) FROM PUBLIC,pp_worker,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pp_planner_engine_claim(text,text,text) TO pp_worker;
-- Unknown Neon proof may be historical; it must still pass existing legacy authorization.
-- Known unpaid/revoked/test/wrong-edition proofs never fall back.
CREATE FUNCTION public.pp_planner_release_route(p_token text,p_edition text)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE oid uuid;
 BEGIN
  IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_edition IS NULL OR p_edition NOT IN ('everyday','wellness','creative','money') THEN RETURN NULL; END IF;
  SELECT a.order_id INTO oid FROM public.shop_checkout_attempts a WHERE a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
  IF oid IS NULL THEN RETURN jsonb_build_object('status','legacy'); END IF;
  IF NOT EXISTS(SELECT 1 FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id JOIN public.shop_order_planners p ON p.order_id=o.id WHERE o.id=oid AND NOT o.is_test AND o.status IN ('paid','fulfilled') AND a.payment_confirmed_at IS NOT NULL AND a.access_revoked_at IS NULL AND p.edition=p_edition AND p.format='full') THEN RETURN NULL; END IF;
  IF EXISTS(SELECT 1 FROM public.pp_planner_order_versions v WHERE v.order_id=oid AND v.edition=p_edition AND v.version='2027.1') THEN RETURN jsonb_build_object('status','engine','version','2027.1'); END IF;
  RETURN jsonb_build_object('status','legacy');
 END $fn$;
REVOKE ALL ON FUNCTION public.pp_planner_release_route(text,text) FROM PUBLIC,pp_worker,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pp_planner_release_route(text,text) TO pp_worker;
COMMIT;
