CREATE OR REPLACE FUNCTION public.pp_studio_games_catalog_write(p_subject uuid, p_expected jsonb, p_edits jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE cfg jsonb; item jsonb; patch jsonb; products jsonb:='[]'::jsonb; k text; live boolean;
BEGIN
IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
SELECT value INTO cfg FROM public.studio_settings WHERE key='pop_peel_games_catalog' FOR UPDATE;
IF NOT FOUND OR jsonb_typeof(cfg->'products') IS DISTINCT FROM 'array' OR cfg->>'currency' IS DISTINCT FROM 'USD' THEN RAISE EXCEPTION 'catalog_unavailable' USING ERRCODE='22023'; END IF;
IF cfg IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'catalog_changed' USING ERRCODE='40001'; END IF;
IF jsonb_typeof(p_edits) IS DISTINCT FROM 'array' OR jsonb_array_length(p_edits)<>jsonb_array_length(cfg->'products') OR jsonb_array_length(p_edits)>50 THEN RAISE EXCEPTION 'invalid_edits' USING ERRCODE='22023'; END IF;
FOR item IN SELECT value FROM jsonb_array_elements(cfg->'products') LOOP
SELECT value INTO STRICT patch FROM jsonb_array_elements(p_edits) WHERE value->>'id'=item->>'id';
IF jsonb_typeof(patch) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(patch))<>9 OR NOT (patch ?& ARRAY['id','name_en','name_es','description_en','description_es','price_cents','bundle_price_cents','published','sale_enabled']) THEN RAISE EXCEPTION 'invalid_game' USING ERRCODE='22023'; END IF;
FOREACH k IN ARRAY ARRAY['name_en','name_es','description_en','description_es'] LOOP
IF jsonb_typeof(patch->k) IS DISTINCT FROM 'string' OR length(btrim(patch->>k)) NOT BETWEEN 1 AND 5000 THEN RAISE EXCEPTION 'invalid_copy' USING ERRCODE='22023'; END IF;
END LOOP;
IF jsonb_typeof(patch->'published') IS DISTINCT FROM 'boolean' OR jsonb_typeof(patch->'sale_enabled') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'invalid_flags' USING ERRCODE='22023'; END IF;
IF item->'bundle_only'='true'::jsonb THEN
IF patch->'published'<>'false'::jsonb OR patch->'sale_enabled'<>'false'::jsonb OR jsonb_typeof(patch->'bundle_price_cents') IS DISTINCT FROM 'number' OR coalesce(patch->>'bundle_price_cents','') !~ '^[0-9]{1,5}$' OR (patch->>'bundle_price_cents')::integer NOT BETWEEN 50 AND 99999 THEN RAISE EXCEPTION 'invalid_bundle' USING ERRCODE='22023'; END IF;
item:=jsonb_set(item,'{bundle_price_cents}',patch->'bundle_price_cents');
ELSE
IF jsonb_typeof(patch->'price_cents') IS DISTINCT FROM 'number' OR coalesce(patch->>'price_cents','') !~ '^[0-9]{1,5}$' OR (patch->>'price_cents')::integer NOT BETWEEN 50 AND 99999 OR (patch->'sale_enabled'='true'::jsonb AND (patch->'published'<>'true'::jsonb OR cfg->'access_ready' IS DISTINCT FROM 'true'::jsonb OR item->>'access_mode' IS DISTINCT FROM 'protected')) THEN RAISE EXCEPTION 'invalid_game_price_or_access' USING ERRCODE='22023'; END IF;
item:=item||jsonb_build_object('price_cents',patch->'price_cents','published',patch->'published','sale_enabled',patch->'sale_enabled');
END IF;
item:=item||jsonb_build_object('name_en',btrim(patch->>'name_en'),'name_es',btrim(patch->>'name_es'),'description_en',btrim(patch->>'description_en'),'description_es',btrim(patch->>'description_es'));
products:=products||jsonb_build_array(item);
END LOOP;
IF products=cfg->'products' THEN RETURN cfg; END IF;
-- Global checkout and access certification flags are not editable through this endpoint.
cfg:=cfg||jsonb_build_object('products',products,'updated_at',clock_timestamp());
UPDATE public.studio_settings SET value=cfg WHERE key='pop_peel_games_catalog';
RETURN cfg;
END $function$
;
REVOKE ALL ON FUNCTION public.pp_studio_games_catalog_write(uuid,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_games_catalog_write(uuid,jsonb,jsonb) TO pp_worker;
