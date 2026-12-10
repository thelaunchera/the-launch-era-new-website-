CREATE OR REPLACE FUNCTION public.pp_studio_pack_write(p_subject uuid,p_slug text,p_action text,p_expected jsonb,p_values jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $fn$
DECLARE p public.shop_packs%ROWTYPE; ids text[]; old_ids text[]; n integer;
BEGIN
 IF NOT coalesce(public.pp_studio_neon_admin_allowed(p_subject),false) THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_slug IS NULL OR p_slug !~ '^[a-z0-9][a-z0-9_-]{0,139}$' OR p_action IS NULL OR p_action NOT IN ('members','names','publish','withdraw') OR jsonb_typeof(p_expected) IS DISTINCT FROM 'object' OR jsonb_typeof(p_values) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid pack request' USING ERRCODE='22023'; END IF;
 SELECT * INTO p FROM public.shop_packs WHERE slug=p_slug FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pack not found' USING ERRCODE='P0002'; END IF;
 SELECT coalesce(array_agg(public_id ORDER BY public_id),ARRAY[]::text[]) INTO old_ids FROM public.shop_pack_members WHERE pack_slug=p_slug;
 IF p_expected IS DISTINCT FROM jsonb_build_object('price_cents',p.price_cents,'published',p.published,'sale_enabled',p.sale_enabled,'name_en',p.name_en,'name_es',p.name_es,'members',to_jsonb(old_ids)) THEN RAISE EXCEPTION 'Pack changed; reload' USING ERRCODE='40001'; END IF;
 IF p_action='members' THEN
  IF p.published OR p.sale_enabled OR jsonb_typeof(p_values->'members') IS DISTINCT FROM 'array' OR p_values- 'members' <> '{}'::jsonb THEN RAISE EXCEPTION 'Pack must be private' USING ERRCODE='22023'; END IF;
  SELECT array_agg(x ORDER BY x) INTO ids FROM jsonb_array_elements_text(p_values->'members') AS t(x);
  n:=cardinality(ids);
  IF n IS NULL OR n NOT BETWEEN 2 AND 100 OR (SELECT count(DISTINCT x) FROM unnest(ids) AS t(x))<>n OR EXISTS(SELECT 1 FROM unnest(ids) AS t(x) WHERE x IS NULL OR x !~ '^[a-z0-9][a-z0-9_-]{0,139}$') THEN RAISE EXCEPTION 'Invalid members' USING ERRCODE='22023'; END IF;
  PERFORM public_id FROM public.shop_catalog WHERE public_id=ANY(ids) ORDER BY public_id FOR UPDATE;
  IF (SELECT count(*) FROM public.shop_catalog WHERE public_id=ANY(ids) AND review_state<>'archived')<>n THEN RAISE EXCEPTION 'Missing or archived sticker' USING ERRCODE='22023'; END IF;
  DELETE FROM public.shop_pack_members WHERE pack_slug=p_slug;
  INSERT INTO public.shop_pack_members(pack_slug,public_id) SELECT p_slug,x FROM unnest(ids) AS t(x);
 ELSIF p_action='names' THEN
  IF p_values-ARRAY['name_en','name_es']<>'{}'::jsonb OR jsonb_typeof(p_values->'name_en') IS DISTINCT FROM 'string' OR jsonb_typeof(p_values->'name_es') IS DISTINCT FROM 'string' OR coalesce(length(trim(p_values->>'name_en')),0) NOT BETWEEN 1 AND 200 OR coalesce(length(trim(p_values->>'name_es')),0) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid names' USING ERRCODE='22023'; END IF;
  UPDATE public.shop_packs SET name_en=trim(p_values->>'name_en'),name_es=trim(p_values->>'name_es') WHERE slug=p_slug;
 ELSE
  IF p_values<>'{}'::jsonb THEN RAISE EXCEPTION 'Invalid publication request' USING ERRCODE='22023'; END IF;
  IF p_action='publish' THEN
   n:=cardinality(old_ids);
   PERFORM public_id FROM public.shop_catalog WHERE public_id=ANY(old_ids) ORDER BY public_id FOR UPDATE;
   IF p.published OR p.sale_enabled OR p.price_cents IS NULL OR p.price_cents<=0 OR n NOT BETWEEN 2 AND 100 OR (SELECT count(*) FROM public.shop_catalog c WHERE c.public_id=ANY(old_ids) AND c.published AND c.sale_enabled AND public.pp_public_preview_source(c.public_id) IS NOT NULL)<>n THEN RAISE EXCEPTION 'Pack not eligible' USING ERRCODE='22023'; END IF;
   UPDATE public.shop_packs SET published=true,sale_enabled=true WHERE slug=p_slug;
  ELSE
   UPDATE public.shop_packs SET published=false,sale_enabled=false WHERE slug=p_slug;
  END IF;
 END IF;
 SELECT * INTO p FROM public.shop_packs WHERE slug=p_slug;
 SELECT coalesce(array_agg(public_id ORDER BY public_id),ARRAY[]::text[]) INTO ids FROM public.shop_pack_members WHERE pack_slug=p_slug;
 RETURN jsonb_build_object('ok',true,'row',to_jsonb(p),'members',to_jsonb(ids));
END
$fn$;
REVOKE ALL ON FUNCTION public.pp_studio_pack_write(uuid,text,text,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_pack_write(uuid,text,text,jsonb,jsonb) TO pp_worker;
