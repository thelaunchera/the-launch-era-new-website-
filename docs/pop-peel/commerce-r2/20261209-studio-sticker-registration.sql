-- Atomic registration after trusted Worker R2 readback. No publication or price changes.
CREATE OR REPLACE FUNCTION public.pp_studio_register_verified_sticker(p_subject uuid,p_details jsonb,p_receipt jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE
 v_slug text:=p_details->>'slug'; v_title text:=btrim(p_details->>'title');
 v_category text:=p_details->>'category'; v_collection uuid:=(p_details->>'collection_id')::uuid;
 v_commercial boolean:=(p_details->>'commercial')::boolean; v_sha text:=p_details->>'sha256';
 v_size bigint:=(p_details->>'size')::bigint; v_path text; v_key text;
 v_qa text:=p_receipt->>'preview_qa'; v_sticker public.stickers%ROWTYPE;
 v_asset public.pop_peel_r2_objects%ROWTYPE; v_catalog public.shop_catalog%ROWTYPE;
 v_now timestamptz:=clock_timestamp();
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501';
 END IF;
 IF v_slug IS NULL OR v_slug !~ '^[a-z0-9][a-z0-9_-]{0,139}$'
 OR v_title IS NULL OR length(v_title) NOT BETWEEN 1 AND 180
 OR v_category IS NULL OR v_category !~ '^[a-z0-9][a-z0-9_-]{0,139}$'
 OR v_commercial IS NULL OR v_sha IS NULL OR v_sha !~ '^[a-f0-9]{64}$'
 OR v_size IS NULL OR v_size NOT BETWEEN 33 AND 41943040 THEN
  RAISE EXCEPTION 'invalid_import_details' USING ERRCODE='22023';
 END IF;
 v_path:='catalog/'||v_slug||'.png'; v_key:='originals/'||v_path;
 IF (p_receipt->>'ok')::boolean IS DISTINCT FROM true
 OR p_receipt->>'r2_key' IS DISTINCT FROM v_key
 OR p_receipt->>'sha256' IS DISTINCT FROM v_sha
 OR (p_receipt->>'size')::bigint IS DISTINCT FROM v_size
 OR coalesce((p_receipt->>'width')::integer,0)<1 OR coalesce((p_receipt->>'height')::integer,0)<1
 OR v_qa IS NULL OR v_qa NOT IN ('passed','pending','rejected')
 OR (v_qa='passed' AND p_receipt->>'preview_key' IS DISTINCT FROM 'previews/catalog-r2/v5/thumb/'||v_slug||'.jpg') THEN
  RAISE EXCEPTION 'invalid_import_receipt' USING ERRCODE='22023';
 END IF;
 IF v_collection IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.collections WHERE id=v_collection) THEN
  RAISE EXCEPTION 'collection_not_found' USING ERRCODE='22023';
 END IF;
 IF v_commercial AND NOT EXISTS(SELECT 1 FROM public.shop_categories WHERE slug=v_category) THEN
  RAISE EXCEPTION 'category_not_found' USING ERRCODE='22023';
 END IF;
 -- Global per-content lock followed by per-slug lock; all retries use identical order.
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-import-sha:'||v_sha,0));
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-import-slug:'||v_slug,0));
 IF EXISTS(SELECT 1 FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-originals' AND sha256=v_sha AND object_path<>v_path AND status='verified') THEN
  RAISE EXCEPTION 'duplicate_content' USING ERRCODE='23505';
 END IF;
 SELECT * INTO v_asset FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-originals' AND object_path=v_path FOR UPDATE;
 IF FOUND THEN
  IF v_asset.r2_key IS DISTINCT FROM v_key OR v_asset.sha256 IS DISTINCT FROM v_sha OR v_asset.source_bytes IS DISTINCT FROM v_size OR v_asset.status IS DISTINCT FROM 'verified' THEN
   RAISE EXCEPTION 'asset_conflict' USING ERRCODE='23505';
  END IF;
 ELSE
  INSERT INTO public.pop_peel_r2_objects(bucket_id,object_path,r2_key,source_bytes,mime_type,sha256,status,attempts,copied_at,verified_at,updated_at,consumers)
  VALUES('pop-peel-originals',v_path,v_key,v_size,'image/png',v_sha,'verified',1,v_now,v_now,v_now,CASE WHEN v_commercial THEN '["shop_catalog"]'::jsonb ELSE '[]'::jsonb END);
 END IF;
 SELECT * INTO v_sticker FROM public.stickers WHERE slug=v_slug FOR UPDATE;
 IF FOUND THEN
  IF v_sticker.storage_path IS DISTINCT FROM v_path OR v_sticker.collection_id IS DISTINCT FROM v_collection OR v_sticker.title IS DISTINCT FROM v_title OR v_sticker.status='archived' THEN
   RAISE EXCEPTION 'sticker_conflict' USING ERRCODE='23505';
  END IF;
 ELSE
  IF EXISTS(SELECT 1 FROM public.stickers WHERE storage_path=v_path) THEN RAISE EXCEPTION 'sticker_path_conflict' USING ERRCODE='23505'; END IF;
  INSERT INTO public.stickers(slug,title,collection_id,storage_path,status) VALUES(v_slug,v_title,v_collection,v_path,'draft') RETURNING * INTO v_sticker;
 END IF;
 IF v_commercial THEN
  SELECT * INTO v_catalog FROM public.shop_catalog WHERE public_id=v_slug FOR UPDATE;
  IF FOUND THEN
   IF v_catalog.sticker_id IS DISTINCT FROM v_sticker.id OR v_catalog.storage_path IS DISTINCT FROM v_path OR v_catalog.category IS DISTINCT FROM v_category OR v_catalog.title IS DISTINCT FROM v_title THEN
    RAISE EXCEPTION 'catalog_conflict' USING ERRCODE='23505';
   END IF;
  ELSE
   INSERT INTO public.shop_catalog(public_id,title,category,sticker_id,storage_path,original_verified,sale_enabled,published,preview_path,preview_qa,review_state)
   VALUES(v_slug,v_title,v_category,v_sticker.id,v_path,true,false,false,CASE WHEN v_qa='passed' THEN v_slug||'.jpg' ELSE NULL END,v_qa,'pending');
  END IF;
 END IF;
 RETURN jsonb_build_object('ok',true,'sticker_id',v_sticker.id,'public_id',CASE WHEN v_commercial THEN v_slug ELSE NULL END,'storage_path',v_path,'width',(p_receipt->>'width')::integer,'height',(p_receipt->>'height')::integer,'bytes',v_size,'r2_status','verified','r2_verified',true,'preview_qa',v_qa,'preview_ready',v_qa='passed');
END
$fn$;
REVOKE ALL ON FUNCTION public.pp_studio_register_verified_sticker(uuid,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_register_verified_sticker(uuid,jsonb,jsonb) TO pp_worker;
