-- Curated anonymous storefront rows, returned via server-only pp_worker. Never expose raw PostgREST.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_public_shop_catalog_page(p_table text,p_limit integer,p_offset integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public,pg_temp AS $$
DECLARE result jsonb;
BEGIN
 IF p_table NOT IN ('shop_catalog','shop_size_prices','shop_categories','shop_packs','shop_pack_members')
   OR p_limit IS NULL OR p_limit<1 OR p_limit>500
   OR p_offset IS NULL OR p_offset<0 OR p_offset>100000 THEN
   RAISE EXCEPTION 'Invalid storefront page';
 END IF;
 IF p_table='shop_catalog' THEN
   SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.display_number),'[]'::jsonb) INTO result FROM (
      SELECT public_id,display_number,category,preview_chunk,preview_path,preview_qa,sale_enabled,original_verified,published_at
      FROM public.shop_catalog WHERE published=true ORDER BY display_number,public_id LIMIT p_limit OFFSET p_offset
   ) x;
 ELSIF p_table='shop_size_prices' THEN
   SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.size),'[]'::jsonb) INTO result FROM (
      SELECT size,price_cents FROM public.shop_size_prices WHERE sale_enabled=true ORDER BY size LIMIT p_limit OFFSET p_offset
   ) x;
 ELSIF p_table='shop_categories' THEN
   SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.slug),'[]'::jsonb) INTO result FROM (
      SELECT slug,name_en,name_es FROM public.shop_categories ORDER BY slug LIMIT p_limit OFFSET p_offset
   ) x;
 ELSIF p_table='shop_packs' THEN
   SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.published_at DESC NULLS LAST,x.slug),'[]'::jsonb) INTO result FROM (
      SELECT slug,name_en,name_es,price_cents,sale_enabled,published_at
      FROM public.shop_packs WHERE published=true ORDER BY published_at DESC NULLS LAST,slug LIMIT p_limit OFFSET p_offset
   ) x;
 ELSIF p_table='shop_pack_members' THEN
   SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.public_id,x.pack_slug),'[]'::jsonb) INTO result FROM (
      SELECT m.pack_slug,m.public_id FROM public.shop_pack_members m
      JOIN public.shop_packs p ON p.slug=m.pack_slug AND p.published=true
      ORDER BY m.public_id,m.pack_slug LIMIT p_limit OFFSET p_offset
   ) x;
 END IF;
 RETURN coalesce(result,'[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.pp_public_shop_catalog_page(text,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_public_shop_catalog_page(text,integer,integer) TO pp_worker;
COMMIT;
