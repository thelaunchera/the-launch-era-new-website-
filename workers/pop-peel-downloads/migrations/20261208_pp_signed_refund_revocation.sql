-- Stripe full-refund access revocation: narrow SECURITY DEFINER bridge for pp_worker.
-- The underlying legacy function performs the atomic order update, access revocation and event insert.
-- This wrapper grants no direct table access and validates Stripe identifiers before delegation.
CREATE OR REPLACE FUNCTION public.pp_revoke_verified_refund(p_event text, p_intent text)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path TO pg_catalog, public, pg_temp
AS $$
  SELECT CASE
    WHEN p_event ~ '^evt_[A-Za-z0-9]+$' AND p_intent ~ '^pi_[A-Za-z0-9]+$'
      THEN public.shop_make_revoke_refund(p_event, p_intent)
    ELSE jsonb_build_object('matched', false)
  END
$$;

REVOKE ALL ON FUNCTION public.pp_revoke_verified_refund(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_revoke_verified_refund(text, text) TO pp_worker;
