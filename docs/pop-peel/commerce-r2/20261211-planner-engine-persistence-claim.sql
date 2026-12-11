-- Reviewed candidate; install only after staging rehearsal. No backfill or actual grants on install.
-- First access may claim exactly one edition only when the existing verified live paid
-- full-planner order and all its included original assets qualify. Preserve revocations.
BEGIN;
CREATE FUNCTION public.pp_planner_engine_claim(p_token text,p_edition text,p_version text)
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
  WHERE o.is_test=false AND o.status IN ('paid','fulfilled')
   AND a.payment_confirmed_at IS NOT NULL AND a.access_revoked_at IS NULL
   AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
   AND p.format='full'
  FOR SHARE OF o,a,p;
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
COMMIT;
