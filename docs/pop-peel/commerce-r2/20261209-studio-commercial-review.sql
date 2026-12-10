-- Explicit admin review, optimistic state check, physical Worker receipt required to publish.
CREATE OR REPLACE FUNCTION public.pp_studio_commercial_review(p_subject uuid,p_public_id text,p_previous text,p_target text,p_receipt jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE v_row public.shop_catalog%ROWTYPE; v_asset public.pop_peel_r2_objects%ROWTYPE; v_sticker uuid; v_result jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_public_id IS NULL OR length(p_public_id) NOT BETWEEN 1 AND 200 OR p_previous IS NULL OR p_previous NOT IN ('pending','qualified','archived') OR p_target IS NULL OR p_target NOT IN ('pending','qualified','archived') THEN RAISE EXCEPTION 'invalid_review' USING ERRCODE='22023'; END IF;
 SELECT sticker_id INTO v_sticker FROM public.shop_catalog WHERE public_id=p_public_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'record_not_found' USING ERRCODE='22023'; END IF;
 IF v_sticker IS NOT NULL THEN PERFORM 1 FROM public.stickers WHERE id=v_sticker FOR UPDATE; END IF;
 SELECT * INTO v_row FROM public.shop_catalog WHERE public_id=p_public_id FOR UPDATE;
 IF NOT FOUND OR v_row.sticker_id IS DISTINCT FROM v_sticker OR v_row.review_state IS DISTINCT FROM p_previous THEN RAISE EXCEPTION 'review_changed_refresh' USING ERRCODE='23505'; END IF;
 IF p_target='qualified' THEN
  IF v_sticker IS NULL OR NOT EXISTS(SELECT 1 FROM public.stickers s WHERE s.id=v_sticker AND s.storage_path=v_row.storage_path AND s.status<>'archived') OR NOT EXISTS(SELECT 1 FROM public.shop_categories WHERE slug=v_row.category) THEN RAISE EXCEPTION 'invalid_sticker_or_category' USING ERRCODE='22023'; END IF;
  SELECT * INTO v_asset FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-originals' AND object_path=v_row.storage_path FOR UPDATE;
  IF NOT FOUND OR v_asset.status IS DISTINCT FROM 'verified' OR v_asset.r2_key IS DISTINCT FROM 'originals/'||v_row.storage_path OR v_asset.sha256 IS NULL OR v_asset.sha256 !~ '^[a-f0-9]{64}$' OR coalesce(v_asset.source_bytes,0)<33 OR v_asset.verified_at IS NULL THEN RAISE EXCEPTION 'original_unverified' USING ERRCODE='22023'; END IF;
  -- Only the trusted Worker may supply a fresh physical verification receipt.
  IF p_receipt IS NULL OR jsonb_typeof(p_receipt)<>'object' OR p_receipt->>'r2_key' IS DISTINCT FROM v_asset.r2_key OR p_receipt->>'sha256' IS DISTINCT FROM v_asset.sha256 OR p_receipt->>'size' IS DISTINCT FROM v_asset.source_bytes::text OR p_receipt->>'preview_qa' IS DISTINCT FROM 'passed' OR p_receipt->>'preview_key' IS DISTINCT FROM 'previews/catalog-r2/v5/thumb/'||p_public_id||'.jpg' OR p_public_id !~ '^[a-z0-9][a-z0-9_-]{0,139}$' THEN RAISE EXCEPTION 'physical_review_required' USING ERRCODE='22023'; END IF;
  UPDATE public.shop_catalog c SET review_state='qualified',published=true,sale_enabled=true,original_verified=true,preview_qa='passed',preview_path=p_public_id||'.jpg',published_at=coalesce(c.published_at,clock_timestamp()) WHERE c.public_id=p_public_id RETURNING to_jsonb(c) INTO v_result;
  UPDATE public.stickers SET status='ready' WHERE id=v_sticker;
 ELSE
  UPDATE public.shop_catalog c SET review_state=p_target,published=false,sale_enabled=false,preview_path=CASE WHEN p_target='archived' THEN NULL ELSE c.preview_path END,preview_chunk=CASE WHEN p_target='archived' THEN NULL ELSE c.preview_chunk END,preview_qa=CASE WHEN p_target='archived' THEN 'pending' ELSE c.preview_qa END WHERE c.public_id=p_public_id RETURNING to_jsonb(c) INTO v_result;
  IF v_sticker IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.shop_catalog c WHERE c.sticker_id=v_sticker AND c.public_id<>p_public_id AND (c.published OR c.sale_enabled)) THEN UPDATE public.stickers SET status=CASE WHEN p_target='archived' THEN 'archived' ELSE 'draft' END WHERE id=v_sticker; END IF;
 END IF;
 RETURN v_result;
END
$fn$;
REVOKE ALL ON FUNCTION public.pp_studio_commercial_review(uuid,text,text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_commercial_review(uuid,text,text,text,jsonb) TO pp_worker;
