BEGIN;
CREATE OR REPLACE FUNCTION public.pp_card_share_artwork_resolve(p_share_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE result jsonb;
BEGIN
 IF p_share_id IS NULL THEN RETURN NULL; END IF;
 SELECT jsonb_build_object('design_id',v.design_id,'language',v.language,'version_no',v.version_no,'r2_key',v.r2_key,'sha256',v.sha256,'size_bytes',v.size_bytes,'mime_type',v.mime_type)
 INTO STRICT result
 FROM public.shop_order_cards c
 JOIN public.orders o ON o.id=c.order_id
 JOIN public.pp_card_order_artwork_versions m ON m.order_id=c.order_id AND m.card_key=c.card_key AND m.design_id=c.design_id AND m.language=c.language
 JOIN public.pp_card_artwork_versions v ON v.design_id=m.design_id AND v.language=m.language AND v.version_no=m.version_no
 JOIN public.pop_peel_r2_objects l ON l.bucket_id=v.bucket_id AND l.object_path=v.object_path
 WHERE c.share_id=p_share_id AND o.is_test=false AND o.status IN ('paid','fulfilled')
 AND EXISTS(SELECT 1 FROM public.shop_checkout_attempts a WHERE a.order_id=o.id AND a.payment_confirmed_at IS NOT NULL AND a.access_revoked_at IS NULL)
 AND l.status='verified' AND l.verified_at IS NOT NULL AND l.r2_key=v.r2_key AND l.sha256=v.sha256 AND l.source_bytes=v.size_bytes AND l.mime_type=v.mime_type;
 RETURN result;
 EXCEPTION WHEN no_data_found OR too_many_rows THEN RETURN NULL;
END;
$function$
;
REVOKE ALL ON FUNCTION public.pp_card_share_artwork_resolve(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_card_share_artwork_resolve(uuid) TO pp_worker;
COMMIT;
