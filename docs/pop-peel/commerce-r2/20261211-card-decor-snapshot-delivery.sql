BEGIN;
CREATE OR REPLACE FUNCTION public.pp_private_card_decor_manifest(p_share uuid,p_token text,p_key text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE m jsonb; er uuid; selected jsonb;
BEGIN
 m:=public.pp_private_card_personalization_manifest(p_share,p_token,p_key);
 IF m IS NULL OR m->>'kind' IS DISTINCT FROM 'personalized' THEN RETURN NULL; END IF;
 selected:=m#>'{settings,stickers}';
 IF m#>'{settings,frontOnly}'='true'::jsonb AND selected IS NOT NULL AND selected<>'[]'::jsonb THEN RETURN NULL; END IF;
 IF p_share IS NOT NULL THEN
  SELECT extras_ref INTO STRICT er FROM public.shop_order_cards WHERE share_id=p_share;
 ELSE
  SELECT c.extras_ref INTO STRICT er FROM public.shop_order_cards c JOIN public.shop_checkout_attempts a ON a.order_id=c.order_id WHERE c.card_key=p_key AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 END IF;
 RETURN public.pp_card_decor_snapshot_manifest(er,selected);
EXCEPTION WHEN no_data_found OR too_many_rows THEN RETURN NULL;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_private_card_decor_manifest(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_card_decor_manifest(uuid,text,text) TO pp_worker;
COMMIT;
