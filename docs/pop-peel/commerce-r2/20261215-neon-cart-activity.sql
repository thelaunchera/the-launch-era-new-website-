-- Existing anonymous cart ledger; no schema/table replacement or business data deletion.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_neon_cart_record(p_id uuid,p_singles jsonb,p_packs jsonb,p_revision bigint,p_request uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
BEGIN
 IF p_id IS NULL OR p_revision IS NULL OR p_revision<0 OR p_revision>extract(epoch FROM now()+interval '1 day')*1000 OR jsonb_typeof(p_singles) IS DISTINCT FROM 'array' OR jsonb_typeof(p_packs) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'invalid cart' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(p_singles)>1000 OR jsonb_array_length(p_packs)>100 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_singles||p_packs) x WHERE jsonb_typeof(x)<>'string' OR (x#>>'{}') !~ '^[a-z0-9][a-z0-9_-]{0,160}$') THEN RAISE EXCEPTION 'invalid cart' USING ERRCODE='22023'; END IF;
 IF p_request IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.shop_checkout_attempts WHERE checkout_request_id=p_request AND stripe_session_id IS NOT NULL) THEN RETURN false; END IF;
 PERFORM public.shop_record_cart(p_id,ARRAY(SELECT jsonb_array_elements_text(p_singles)),ARRAY(SELECT jsonb_array_elements_text(p_packs)),p_revision,p_request);
 RETURN true;
END $fn$;
CREATE OR REPLACE FUNCTION public.pp_studio_neon_cart_read(p_subject uuid,p_cutoff timestamptz,p_offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_cutoff IS NULL OR p_cutoff<now()-interval '31 days' OR p_cutoff>now()+interval '1 minute' OR p_offset IS NULL OR p_offset<0 THEN RAISE EXCEPTION 'invalid page' USING ERRCODE='22023'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.updated_at DESC,c.id),'[]'::jsonb) FROM (SELECT id,singles,packs,total_cents,request_id,created_at,updated_at,revision FROM public.shop_cart_activity WHERE updated_at>=p_cutoff ORDER BY updated_at DESC,id LIMIT 200 OFFSET p_offset) c);
END $fn$;
REVOKE ALL ON FUNCTION public.pp_neon_cart_record(uuid,jsonb,jsonb,bigint,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_neon_cart_read(uuid,timestamptz,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_neon_cart_record(uuid,jsonb,jsonb,bigint,uuid) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_neon_cart_read(uuid,timestamptz,integer) TO pp_worker;
COMMIT;
