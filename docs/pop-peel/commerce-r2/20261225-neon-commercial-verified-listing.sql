CREATE OR REPLACE FUNCTION public.pp_studio_listing_source(p_subject uuid, p_sticker uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE path text; asset jsonb;
BEGIN
IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
SELECT storage_path INTO path FROM public.stickers WHERE id=p_sticker AND status<>'archived';
IF path IS NULL OR path !~ '^(catalog/[a-zA-Z0-9_-]+|recovered-lab/[a-f0-9]{64})[.]png$' THEN RETURN NULL; END IF;
IF EXISTS(SELECT 1 FROM public.shop_catalog WHERE sticker_id=p_sticker OR storage_path=path) THEN RETURN NULL; END IF;
asset:=public.pp_studio_private_original(p_subject,path);
IF asset IS NULL THEN RETURN NULL; END IF;
RETURN asset||jsonb_build_object('storage_path',path); END $function$
;
CREATE OR REPLACE FUNCTION public.pp_studio_listing_create(p_subject uuid, p_sticker uuid, p_title text, p_category text, p_receipt jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE src jsonb; path text; listing public.shop_catalog%ROWTYPE; pid text;
BEGIN
IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
IF p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 1 AND 180 OR p_category IS NULL OR NOT EXISTS(SELECT 1 FROM public.shop_categories WHERE slug=p_category) THEN RAISE EXCEPTION 'invalid_listing' USING ERRCODE='22023'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended('pp-listing:'||p_sticker::text,0));
PERFORM 1 FROM public.stickers WHERE id=p_sticker AND status<>'archived' FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'sticker_unavailable' USING ERRCODE='22023'; END IF;
src:=public.pp_studio_listing_source(p_subject,p_sticker);
IF src IS NULL OR src IS DISTINCT FROM (p_receipt-'public_id') THEN RAISE EXCEPTION 'original_not_verified' USING ERRCODE='22023'; END IF;
path:=src->>'storage_path'; pid:=p_receipt->>'public_id'; IF pid IS NULL OR pid !~ '^pp-[a-f0-9]{12}$' THEN RAISE EXCEPTION 'invalid_public_id' USING ERRCODE='22023'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended('pp-listing-path:'||path,0));
IF EXISTS(SELECT 1 FROM public.shop_catalog WHERE sticker_id=p_sticker OR storage_path=path OR public_id=pid) THEN RAISE EXCEPTION 'listing_exists' USING ERRCODE='23505'; END IF;
INSERT INTO public.shop_catalog(public_id,title,category,sticker_id,storage_path,original_verified,sale_enabled,published,preview_path,preview_qa,review_state) VALUES(pid,btrim(p_title),p_category,p_sticker,path,true,false,false,pid||'.jpg','pending','pending') RETURNING * INTO listing;
RETURN jsonb_build_object('ok',true,'public_id',listing.public_id,'sticker_id',listing.sticker_id,'display_number',listing.display_number,'published',listing.published,'sale_enabled',listing.sale_enabled,'review_state',listing.review_state,'r2_verified',true); END $function$
;
REVOKE ALL ON FUNCTION public.pp_studio_listing_source(uuid,uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_listing_create(uuid,uuid,text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_listing_source(uuid,uuid) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_listing_create(uuid,uuid,text,text,jsonb) TO pp_worker;
