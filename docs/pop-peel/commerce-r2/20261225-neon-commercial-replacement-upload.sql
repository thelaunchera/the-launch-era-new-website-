CREATE OR REPLACE FUNCTION public.pp_studio_listing_upload(p_subject uuid, p_sticker uuid, p_title text, p_category text, p_public_id text, p_sha text, p_size bigint, p_receipt jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE path text; asset public.pop_peel_r2_objects%ROWTYPE; listing public.shop_catalog%ROWTYPE; stamp timestamptz:=clock_timestamp();
BEGIN
IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
IF p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 1 AND 180 OR p_category IS NULL OR NOT EXISTS(SELECT 1 FROM public.shop_categories WHERE slug=p_category) OR p_public_id IS NULL OR p_public_id !~ '^pp-[a-f0-9]{12}$' OR p_sha IS NULL OR p_sha !~ '^[a-f0-9]{64}$' OR p_size IS NULL OR p_size NOT BETWEEN 33 AND 41943040 THEN RAISE EXCEPTION 'invalid_listing' USING ERRCODE='22023'; END IF;
path:='catalog/'||p_public_id||'-'||left(p_sha,12)||'.png';
PERFORM pg_advisory_xact_lock(hashtextextended('pp-import-sha:'||p_sha,0));
PERFORM pg_advisory_xact_lock(hashtextextended('pp-listing:'||p_sticker::text,0));
PERFORM pg_advisory_xact_lock(hashtextextended('pp-listing-path:'||path,0));
PERFORM 1 FROM public.stickers WHERE id=p_sticker AND status<>'archived' FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'sticker_unavailable' USING ERRCODE='22023'; END IF;
IF EXISTS(SELECT 1 FROM public.shop_catalog WHERE sticker_id=p_sticker OR storage_path=path OR public_id=p_public_id) THEN RAISE EXCEPTION 'listing_exists' USING ERRCODE='23505'; END IF;
IF EXISTS(SELECT 1 FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-originals' AND sha256=p_sha AND object_path<>path AND status='verified') OR EXISTS(SELECT 1 FROM public.stickers WHERE storage_path=path AND id<>p_sticker) THEN RAISE EXCEPTION 'duplicate_content' USING ERRCODE='23505'; END IF;
SELECT * INTO asset FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-originals' AND object_path=path FOR UPDATE;
IF FOUND AND (asset.r2_key IS DISTINCT FROM 'originals/'||path OR asset.sha256 IS DISTINCT FROM p_sha OR asset.source_bytes IS DISTINCT FROM p_size OR asset.status IS DISTINCT FROM 'verified') THEN RAISE EXCEPTION 'asset_conflict' USING ERRCODE='23505'; END IF;
IF p_receipt IS NULL THEN RETURN jsonb_build_object('ok',true,'storage_path',path); END IF;
IF (p_receipt->>'ok')::boolean IS DISTINCT FROM true OR p_receipt->>'r2_key' IS DISTINCT FROM 'originals/'||path OR p_receipt->>'sha256' IS DISTINCT FROM p_sha OR (p_receipt->>'size')::bigint IS DISTINCT FROM p_size OR coalesce((p_receipt->>'width')::integer,0)<1 OR coalesce((p_receipt->>'height')::integer,0)<1 THEN RAISE EXCEPTION 'invalid_receipt' USING ERRCODE='22023'; END IF;
IF asset.object_path IS NULL THEN INSERT INTO public.pop_peel_r2_objects(bucket_id,object_path,r2_key,source_bytes,mime_type,sha256,status,attempts,copied_at,verified_at,updated_at,consumers) VALUES('pop-peel-originals',path,'originals/'||path,p_size,'image/png',p_sha,'verified',1,stamp,stamp,stamp,'["shop_catalog"]'::jsonb); END IF;
INSERT INTO public.shop_catalog(public_id,title,category,sticker_id,storage_path,original_verified,sale_enabled,published,preview_path,preview_qa,review_state) VALUES(p_public_id,btrim(p_title),p_category,p_sticker,path,true,false,false,p_public_id||'.jpg','pending','pending') RETURNING * INTO listing;
RETURN jsonb_build_object('ok',true,'public_id',listing.public_id,'sticker_id',listing.sticker_id,'display_number',listing.display_number,'published',listing.published,'sale_enabled',listing.sale_enabled,'review_state',listing.review_state,'storage_path',listing.storage_path,'r2_verified',true); END $function$
;
REVOKE ALL ON FUNCTION public.pp_studio_listing_upload(uuid,uuid,text,text,text,text,bigint,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_listing_upload(uuid,uuid,text,text,text,text,bigint,jsonb) TO pp_worker;
