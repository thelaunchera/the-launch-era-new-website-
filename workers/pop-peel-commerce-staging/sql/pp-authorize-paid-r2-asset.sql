-- Existing purchase token to verified private sticker asset. No TEST or revoked access.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_authorize_paid_r2_asset(p_token text,p_asset text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp AS $$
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
 AND r.status='verified' AND r.verified_at IS NOT NULL AND r.r2_key LIKE 'originals/catalog/%';
 IF matches<>1 THEN RETURN NULL; END IF;
 RETURN k;
END $$;;
REVOKE ALL ON FUNCTION public.pp_authorize_paid_r2_asset(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_authorize_paid_r2_asset(text,text) TO pp_worker;
COMMIT;
