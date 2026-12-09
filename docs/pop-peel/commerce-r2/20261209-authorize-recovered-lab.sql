BEGIN;
CREATE OR REPLACE FUNCTION public.pp_private_order_sticker_library(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE oid uuid; assets jsonb; other_count bigint;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' THEN RETURN NULL; END IF;
 SELECT o.id INTO oid FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 WHERE o.is_test=false AND o.status IN ('paid','fulfilled') AND a.payment_confirmed_at IS NOT NULL
 AND a.access_revoked_at IS NULL AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 IF oid IS NULL THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',s.public_id,'title',s.title,'quantity',s.quantity) ORDER BY s.public_id),'[]'::jsonb)
 INTO assets FROM public.shop_order_assets s WHERE s.order_id=oid
 AND EXISTS (SELECT 1 FROM public.pop_peel_r2_objects r WHERE r.object_path=s.storage_path AND r.bucket_id='pop-peel-originals' AND r.status='verified' AND r.verified_at IS NOT NULL AND (r.r2_key ~ '^originals/catalog/[a-z0-9][a-z0-9_./-]{0,200}\.png$' OR r.r2_key ~ '^originals/recovered-lab/[0-9a-f]{64}\.png$') AND position('..' in r.r2_key)=0);
 SELECT (SELECT count(*) FROM public.shop_order_cards WHERE order_id=oid)+(SELECT count(*) FROM public.shop_order_planners WHERE order_id=oid)+(SELECT count(*) FROM public.shop_order_games WHERE order_id=oid) INTO other_count;
 RETURN jsonb_build_object('stickers',assets,'other_product_count',other_count,'sticker_count',(SELECT count(*) FROM public.shop_order_assets WHERE order_id=oid));
END $function$;

CREATE OR REPLACE FUNCTION public.pp_authorize_paid_r2_asset(p_token text, p_asset text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE k text; matches bigint;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_asset IS NULL OR length(p_asset)>200 THEN RETURN NULL; END IF;
 SELECT min(r.r2_key),count(DISTINCT r.r2_key) INTO k,matches
 FROM public.shop_checkout_attempts a JOIN public.orders o ON o.id=a.order_id
 JOIN public.shop_order_assets s ON s.order_id=o.id
 JOIN public.pop_peel_r2_objects r ON r.object_path=s.storage_path AND r.bucket_id='pop-peel-originals'
 WHERE a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
 AND a.payment_confirmed_at IS NOT NULL AND a.access_revoked_at IS NULL
 AND o.is_test=false AND o.status IN ('paid','fulfilled') AND s.public_id=p_asset
 AND r.status='verified' AND r.verified_at IS NOT NULL AND (r.r2_key ~ '^originals/catalog/[a-z0-9][a-z0-9_./-]{0,200}\.png$' OR r.r2_key ~ '^originals/recovered-lab/[0-9a-f]{64}\.png$') AND position('..' in r.r2_key)=0;
 IF matches<>1 THEN RETURN NULL; END IF;
 RETURN k;
END $function$;
COMMIT;
