CREATE OR REPLACE FUNCTION public.pp_studio_library_list(p_subject uuid, p_kind text, p_offset integer, p_limit integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE result jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 IF p_offset IS NULL OR p_offset<0 OR p_offset>1000000 OR p_limit IS NULL OR p_limit<1 OR p_limit>500 THEN
  RAISE EXCEPTION 'invalid_page' USING ERRCODE='22023';
 END IF;
 CASE p_kind
 WHEN 'stickers' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.id),'[]'::jsonb) INTO result FROM
   (SELECT id,collection_id,slug,title,drive_file_url,storage_path,status,created_at FROM public.stickers ORDER BY id OFFSET p_offset LIMIT p_limit) x;
 WHEN 'collections' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.slug,x.id),'[]'::jsonb) INTO result FROM
   (SELECT id,slug,name_en,name_es,drive_folder_url,created_at FROM public.collections ORDER BY slug,id OFFSET p_offset LIMIT p_limit) x;
 WHEN 'shop_categories' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.slug),'[]'::jsonb) INTO result FROM
   (SELECT slug,name_en,name_es FROM public.shop_categories ORDER BY slug OFFSET p_offset LIMIT p_limit) x;
 WHEN 'shop_catalog' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.public_id),'[]'::jsonb) INTO result FROM
   (SELECT public_id,title,category,sticker_id,storage_path,original_verified,sale_enabled,published,preview_chunk,preview_path,preview_qa,preview_width,preview_height,display_number,review_state,published_at FROM public.shop_catalog ORDER BY public_id OFFSET p_offset LIMIT p_limit) x;
 WHEN 'shop_packs' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.slug),'[]'::jsonb) INTO result FROM
   (SELECT slug,name_en,name_es,price_cents,sale_enabled,published,published_at FROM public.shop_packs ORDER BY slug OFFSET p_offset LIMIT p_limit) x;
 WHEN 'shop_pack_members' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.pack_slug,x.public_id),'[]'::jsonb) INTO result FROM
   (SELECT pack_slug,public_id FROM public.shop_pack_members ORDER BY pack_slug,public_id OFFSET p_offset LIMIT p_limit) x;
 ELSE RAISE EXCEPTION 'invalid_kind' USING ERRCODE='22023';
 END CASE;
 RETURN result;
END
$function$
;
REVOKE ALL ON FUNCTION public.pp_studio_library_list(uuid,text,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_library_list(uuid,text,integer,integer) TO pp_worker;
