CREATE OR REPLACE FUNCTION public.pp_studio_card_gifts_read(p_subject uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(public_id ORDER BY public_id) FROM public.shop_card_bonus_catalog),'[]'::jsonb);
END $function$;

CREATE OR REPLACE FUNCTION public.pp_studio_card_gifts_write(p_subject uuid, p_expected text[], p_ids text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE current_ids text[]; new_ids text[]; expected_ids text[]; eligible_count integer;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_ids IS NULL OR cardinality(p_ids)<>10 OR (SELECT count(DISTINCT x) FROM unnest(p_ids) x)<>10 OR p_expected IS NULL OR cardinality(p_expected)>100 OR (SELECT count(DISTINCT x) FROM unnest(p_expected) x)<>cardinality(p_expected) THEN RAISE EXCEPTION 'Invalid selection' USING ERRCODE='22023'; END IF;
 SELECT array_agg(x ORDER BY x) INTO new_ids FROM unnest(p_ids) x;
 SELECT coalesce(array_agg(x ORDER BY x),ARRAY[]::text[]) INTO expected_ids FROM unnest(p_expected) x;
 LOCK TABLE public.shop_card_bonus_catalog IN SHARE ROW EXCLUSIVE MODE;
 SELECT coalesce(array_agg(public_id ORDER BY public_id),ARRAY[]::text[]) INTO current_ids FROM public.shop_card_bonus_catalog;
 IF current_ids IS DISTINCT FROM expected_ids THEN RAISE EXCEPTION 'Selection changed; reload' USING ERRCODE='40001'; END IF;
 SELECT count(*) INTO eligible_count FROM (SELECT public_id FROM public.shop_catalog WHERE public_id=ANY(new_ids) AND published IS TRUE AND sale_enabled IS TRUE AND original_verified IS TRUE AND preview_qa='passed' AND review_state='qualified' AND storage_path IS NOT NULL ORDER BY public_id FOR UPDATE) eligible;
 IF eligible_count<>10 THEN RAISE EXCEPTION 'Every gift sticker must be published and fully verified' USING ERRCODE='22023'; END IF;
 IF current_ids IS DISTINCT FROM new_ids THEN
 DELETE FROM public.shop_card_bonus_catalog WHERE NOT(public_id=ANY(new_ids));
 INSERT INTO public.shop_card_bonus_catalog(public_id) SELECT x FROM unnest(new_ids) x WHERE NOT(x=ANY(current_ids));
 END IF;
 RETURN public.pp_studio_card_gifts_read(p_subject);
END $function$;

REVOKE ALL ON FUNCTION public.pp_studio_card_gifts_read(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_card_gifts_write(uuid,text[],text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_card_gifts_read(uuid) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_card_gifts_write(uuid,text[],text[]) TO pp_worker;
