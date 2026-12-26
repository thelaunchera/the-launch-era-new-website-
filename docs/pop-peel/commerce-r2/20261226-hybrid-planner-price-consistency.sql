CREATE OR REPLACE FUNCTION public.pp_studio_planner_prices_repair(p_subject uuid, p_expected jsonb, p_edit jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE cfg jsonb; item jsonb; patch jsonb; products jsonb:='[]'::jsonb; gift jsonb; price integer; fullprice integer;
BEGIN
IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
SELECT value INTO cfg FROM public.studio_settings WHERE key='pop_peel_planner_commerce_draft' FOR UPDATE;
IF NOT FOUND OR cfg IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'config_changed' USING ERRCODE='40001'; END IF;
IF jsonb_typeof(p_edit) IS DISTINCT FROM 'object' OR NOT (p_edit ?& ARRAY['products','bundle_cents','gifts']) OR (SELECT count(*) FROM jsonb_object_keys(p_edit))<>3 OR jsonb_typeof(p_edit->'products') IS DISTINCT FROM 'array' OR jsonb_array_length(p_edit->'products')<>jsonb_array_length(cfg->'products') OR jsonb_typeof(p_edit->'gifts') IS DISTINCT FROM 'array' OR jsonb_array_length(p_edit->'gifts')>500 OR coalesce(p_edit->>'bundle_cents','') !~ '^[0-9]{1,6}$' OR (p_edit->>'bundle_cents')::integer NOT BETWEEN 50 AND 999999 THEN RAISE EXCEPTION 'invalid_config' USING ERRCODE='22023'; END IF;
FOR item IN SELECT value FROM jsonb_array_elements(cfg->'products') LOOP
SELECT value INTO STRICT patch FROM jsonb_array_elements(p_edit->'products') WHERE value->>'id'=item->>'id';
IF coalesce(patch->>'pdf_cents','') !~ '^[0-9]{1,6}$' OR coalesce(patch->>'full_cents','') !~ '^[0-9]{1,6}$' THEN RAISE EXCEPTION 'invalid_price' USING ERRCODE='22023'; END IF;
price:=(patch->>'pdf_cents')::integer; fullprice:=(patch->>'full_cents')::integer;
IF price NOT BETWEEN 50 AND 999999 OR fullprice NOT BETWEEN price AND 999999 THEN RAISE EXCEPTION 'invalid_price' USING ERRCODE='22023'; END IF;
products:=products||jsonb_build_array(item||jsonb_build_object('pdf_cents',price,'full_cents',fullprice));
END LOOP;
IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_edit->'gifts') x GROUP BY x->>'pack_slug' HAVING count(*)>1) THEN RAISE EXCEPTION 'duplicate_gift' USING ERRCODE='22023'; END IF;
FOR gift IN SELECT value FROM jsonb_array_elements(p_edit->'gifts') LOOP
IF jsonb_typeof(gift) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(gift))<>3 OR NOT (gift ?& ARRAY['pack_slug','planner_id','format']) OR coalesce(gift->>'format','') NOT IN ('pdf','full') OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(products) x WHERE x->>'id'=gift->>'planner_id') OR NOT EXISTS(SELECT 1 FROM public.shop_packs WHERE slug=gift->>'pack_slug') THEN RAISE EXCEPTION 'invalid_gift' USING ERRCODE='22023'; END IF;
END LOOP;
IF products=cfg->'products' AND p_edit->'gifts'=cfg->'gifts' AND p_edit->'bundle_cents'=cfg->'bundle_cents' THEN RETURN cfg; END IF;
cfg:=cfg||jsonb_build_object('products',products,'gifts',p_edit->'gifts','bundle_cents',(p_edit->>'bundle_cents')::integer,'updated_at',clock_timestamp());
UPDATE public.studio_settings SET value=cfg WHERE key='pop_peel_planner_commerce_draft';
RETURN cfg;
END $function$
;
REVOKE ALL ON FUNCTION public.pp_studio_planner_prices_repair(uuid,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_planner_prices_repair(uuid,jsonb,jsonb) TO pp_worker;
