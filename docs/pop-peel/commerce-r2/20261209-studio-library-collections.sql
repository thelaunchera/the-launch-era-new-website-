-- Explicit collection/category operations; no generic table mutation or direct grants.
CREATE OR REPLACE FUNCTION public.pp_studio_library_collection_write(p_subject uuid,p_kind text,p_id uuid,p_values jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE v_slug text; v_en text; v_es text; v_url text; v_result jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_values IS NULL OR jsonb_typeof(p_values)<>'object' THEN RAISE EXCEPTION 'invalid_values' USING ERRCODE='22023'; END IF;
 v_slug:=btrim(p_values->>'slug'); v_en:=btrim(p_values->>'name_en'); v_es:=btrim(p_values->>'name_es'); v_url:=nullif(btrim(p_values->>'drive_folder_url'),'');
 IF v_slug IS NULL OR v_slug !~ '^[a-z0-9][a-z0-9_-]{0,139}$' OR v_en IS NULL OR length(v_en) NOT BETWEEN 1 AND 180 OR v_es IS NULL OR length(v_es) NOT BETWEEN 1 AND 180 OR (v_url IS NOT NULL AND (length(v_url)>2048 OR v_url !~ '^https://drive[.]google[.]com/')) THEN RAISE EXCEPTION 'invalid_values' USING ERRCODE='22023'; END IF;
 IF p_kind='collections' THEN
  IF (p_values - ARRAY['slug','name_en','name_es','drive_folder_url'])<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_fields' USING ERRCODE='22023'; END IF;
  IF p_id IS NULL THEN
   INSERT INTO public.collections AS c(slug,name_en,name_es,drive_folder_url) VALUES(v_slug,v_en,v_es,v_url) RETURNING to_jsonb(c) INTO v_result;
  ELSE
   UPDATE public.collections AS c SET slug=v_slug,name_en=v_en,name_es=v_es,drive_folder_url=v_url WHERE c.id=p_id RETURNING to_jsonb(c) INTO v_result;
  END IF;
 ELSIF p_kind='shop_categories' AND p_id IS NULL THEN
  IF (p_values - ARRAY['slug','name_en','name_es'])<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_fields' USING ERRCODE='22023'; END IF;
  INSERT INTO public.shop_categories AS c(slug,name_en,name_es) VALUES(v_slug,v_en,v_es) RETURNING to_jsonb(c) INTO v_result;
 ELSE RAISE EXCEPTION 'invalid_kind' USING ERRCODE='22023';
 END IF;
 IF v_result IS NULL THEN RAISE EXCEPTION 'record_not_found' USING ERRCODE='22023'; END IF;
 RETURN v_result;
END
$fn$;
REVOKE ALL ON FUNCTION public.pp_studio_library_collection_write(uuid,text,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_library_collection_write(uuid,text,uuid,jsonb) TO pp_worker;
