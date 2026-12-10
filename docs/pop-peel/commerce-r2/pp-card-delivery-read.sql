BEGIN;
CREATE OR REPLACE FUNCTION public.pp_card_delivery_read(p_share uuid, p_token text, p_key text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO pg_catalog, pg_temp
AS $fn$
DECLARE item public.shop_order_cards%ROWTYPE;
BEGIN
 IF p_share IS NOT NULL AND p_token IS NULL AND p_key IS NULL THEN
  SELECT c.* INTO item FROM public.shop_order_cards c WHERE c.share_id=p_share;
 ELSIF p_share IS NULL AND p_token ~ '^[A-Za-z0-9_-]{43}$' AND length(p_key) BETWEEN 1 AND 200 THEN
  SELECT c.* INTO item FROM public.shop_order_cards c
  JOIN public.shop_checkout_attempts a ON a.order_id=c.order_id
  WHERE c.card_key=p_key AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 ELSE RETURN NULL;
 END IF;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF NOT EXISTS (
   SELECT FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
   WHERE o.id=item.order_id AND NOT o.is_test AND o.status IN ('paid','fulfilled')
   AND a.payment_confirmed_at IS NOT NULL AND a.access_revoked_at IS NULL
   AND (p_share IS NOT NULL OR a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex'))
 ) THEN RETURN '{"unavailable":true}'::jsonb; END IF;
 RETURN jsonb_build_object('share_id',item.share_id,'has_extras',item.extras_ref IS NOT NULL,
   'card',jsonb_build_object('key',item.card_key,'id',item.design_id,'format',item.format,
   'lang',item.language,'bg',item.background_id,'to',item.recipient,'from',item.sender,'message',item.message));
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_card_delivery_read(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_card_delivery_read(uuid,text,text) TO pp_worker;
COMMIT;
