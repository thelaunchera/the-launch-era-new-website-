CREATE OR REPLACE FUNCTION public.pp_studio_commercial_metadata(p_subject uuid,p_public_id text,p_previous jsonb,p_values jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE v_old public.shop_catalog%ROWTYPE; v_title text; v_category text; v_result jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_public_id IS NULL OR length(p_public_id) NOT BETWEEN 1 AND 200 OR p_values IS NULL OR jsonb_typeof(p_values)<>'object' OR p_values='{}'::jsonb OR (p_values-ARRAY['title','category'])<>'{}'::jsonb OR p_previous IS NULL OR jsonb_typeof(p_previous)<>'object' OR (p_previous-ARRAY['title','category'])<>'{}'::jsonb OR NOT (p_previous ?& ARRAY['title','category']) THEN RAISE EXCEPTION 'invalid_fields' USING ERRCODE='22023'; END IF;
 SELECT * INTO v_old FROM public.shop_catalog WHERE public_id=p_public_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'record_not_found' USING ERRCODE='22023'; END IF;
 IF v_old.title IS DISTINCT FROM p_previous->>'title' OR v_old.category IS DISTINCT FROM p_previous->>'category' THEN RAISE EXCEPTION 'metadata_changed_refresh' USING ERRCODE='23505'; END IF;
 v_title:=CASE WHEN p_values?'title' THEN btrim(p_values->>'title') ELSE v_old.title END;
 v_category:=CASE WHEN p_values?'category' THEN btrim(p_values->>'category') ELSE v_old.category END;
 IF v_title IS NULL OR length(v_title) NOT BETWEEN 1 AND 180 OR v_category IS NULL OR length(v_category)>160 OR (v_category IS DISTINCT FROM v_old.category AND (v_category !~ '^[a-z0-9][a-z0-9_-]{0,159}$' OR NOT EXISTS(SELECT 1 FROM public.shop_categories WHERE slug=v_category))) THEN RAISE EXCEPTION 'invalid_metadata' USING ERRCODE='22023'; END IF;
 UPDATE public.shop_catalog c SET title=v_title,category=v_category WHERE c.public_id=p_public_id RETURNING to_jsonb(c) INTO v_result;
 RETURN v_result;
END
$fn$;
REVOKE ALL ON FUNCTION public.pp_studio_commercial_metadata(uuid,text,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_commercial_metadata(uuid,text,jsonb,jsonb) TO pp_worker;
