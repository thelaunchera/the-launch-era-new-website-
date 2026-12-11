-- Reuse the exact existing 43-character purchase link and full-planner entitlement.
-- Legacy v48 checks token SHA-256, payment confirmation, nonrevocation, paid/fulfilled
-- status and edition/full format. Production additionally excludes test orders,
-- consistent with the existing Neon private sticker library. No free or PDF access.
CREATE OR REPLACE FUNCTION public.pp_private_planner_natalia_audio(p_purchase_token text,p_edition text,p_lang text,p_track text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO pg_catalog,pg_temp
AS $function$
BEGIN
 IF p_purchase_token IS NULL OR p_purchase_token !~ '^[A-Za-z0-9_-]{43}$'
 OR p_edition IS NULL OR p_edition NOT IN ('everyday','wellness','creative','money')
 OR p_lang IS NULL OR p_lang NOT IN ('en','es')
 OR p_track IS NULL OR p_track NOT IN ('soft','close') THEN RETURN NULL; END IF;
 IF NOT EXISTS (
 SELECT 1 FROM public.orders o
 JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 JOIN public.shop_order_planners p ON p.order_id=o.id
 WHERE o.is_test=false AND o.status IN ('paid','fulfilled')
 AND a.payment_confirmed_at IS NOT NULL AND a.access_revoked_at IS NULL
 AND a.access_token_hash=encode(extensions.digest(convert_to(p_purchase_token,'UTF8'),'sha256'),'hex')
 AND p.edition=p_edition AND p.format='full'
 ) THEN RETURN NULL; END IF;
 RETURN public.pp_planner_natalia_audio_baseline(p_track,p_lang);
END
$function$;
REVOKE ALL ON FUNCTION public.pp_private_planner_natalia_audio(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_planner_natalia_audio(text,text,text,text) TO pp_worker;
