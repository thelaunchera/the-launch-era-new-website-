-- Partial library backend; never replace mixed-product library before full migration.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_private_order_sticker_library(p_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
DECLARE oid uuid; assets jsonb; other_count bigint;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' THEN RETURN NULL; END IF;
 SELECT o.id INTO oid FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 WHERE o.is_test=false AND o.status IN ('paid','fulfilled') AND a.payment_confirmed_at IS NOT NULL
 AND a.access_revoked_at IS NULL AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 IF oid IS NULL THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.public_id,'title',s.title,'quantity',s.quantity) ORDER BY s.public_id),'[]'::jsonb)
 INTO assets FROM public.shop_order_assets s WHERE s.order_id=oid
 AND EXISTS (SELECT 1 FROM public.pop_peel_r2_objects r WHERE r.object_path=s.storage_path AND r.bucket_id='pop-peel-originals' AND r.status='verified' AND r.verified_at IS NOT NULL AND r.r2_key LIKE 'originals/catalog/%');
 SELECT (SELECT count(*) FROM public.shop_order_cards WHERE order_id=oid)+(SELECT count(*) FROM public.shop_order_planners WHERE order_id=oid)+(SELECT count(*) FROM public.shop_order_games WHERE order_id=oid) INTO other_count;
 RETURN jsonb_build_object('stickers',assets,'other_product_count',other_count,'sticker_count',(SELECT count(*) FROM public.shop_order_assets WHERE order_id=oid));
END $$;;
REVOKE ALL ON FUNCTION public.pp_private_order_sticker_library(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_order_sticker_library(text) TO pp_worker;
COMMIT;
