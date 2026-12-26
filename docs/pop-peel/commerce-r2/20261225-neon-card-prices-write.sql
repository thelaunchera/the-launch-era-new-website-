CREATE OR REPLACE FUNCTION public.pp_studio_card_prices_write(p_subject uuid, p_expected jsonb, p_prices jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE current_value jsonb; k text; v jsonb;
BEGIN
IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
IF jsonb_typeof(p_prices) IS DISTINCT FROM 'object' OR NOT (p_prices ?& ARRAY['digital','print','animated']) OR (SELECT count(*) FROM jsonb_object_keys(p_prices))<>3 THEN RAISE EXCEPTION 'invalid_prices' USING ERRCODE='22023'; END IF;
FOR k,v IN SELECT key,value FROM jsonb_each(p_prices) LOOP
IF jsonb_typeof(v) IS DISTINCT FROM 'number' OR v::text !~ '^[0-9]{1,7}$' OR (v::text)::integer NOT BETWEEN 1 AND 1000000 THEN RAISE EXCEPTION 'invalid_price' USING ERRCODE='22023'; END IF;
END LOOP;
SELECT value INTO current_value FROM public.studio_settings WHERE key='pop_peel_card_pricing' FOR UPDATE;
IF NOT FOUND OR jsonb_typeof(current_value) IS DISTINCT FROM 'object' OR current_value->>'currency' IS DISTINCT FROM 'usd' THEN RAISE EXCEPTION 'setting_unavailable' USING ERRCODE='22023'; END IF;
IF current_value->'prices' IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'prices_changed' USING ERRCODE='40001'; END IF;
IF current_value->'prices'=p_prices THEN RETURN current_value; END IF;
UPDATE public.studio_settings SET value=jsonb_set(current_value,'{prices}',p_prices,false) WHERE key='pop_peel_card_pricing' RETURNING value INTO current_value;
RETURN current_value;
END $function$
;
REVOKE ALL ON FUNCTION public.pp_studio_card_prices_write(uuid,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_card_prices_write(uuid,jsonb,jsonb) TO pp_worker;
