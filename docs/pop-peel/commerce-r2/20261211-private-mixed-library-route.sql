-- Distinguish historical credentials from known but denied orders; read only.
BEGIN;
CREATE FUNCTION public.pp_private_mixed_library_route(p_token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE matches bigint; library jsonb; rewards jsonb;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' THEN RETURN jsonb_build_object('route','denied'); END IF;
 SELECT count(*) INTO matches FROM public.shop_checkout_attempts a
 WHERE a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 IF matches=0 THEN RETURN jsonb_build_object('route','legacy'); END IF;
 IF matches<>1 THEN RETURN jsonb_build_object('route','denied'); END IF;
 library:=public.pp_private_order_mixed_library(p_token);
 IF library IS NULL THEN RETURN jsonb_build_object('route','denied'); END IF;
 IF EXISTS (SELECT 1 FROM jsonb_array_elements(library->'games') g WHERE g->>'slug'='game-sticker-quest') THEN
  rewards:=public.pp_private_quest_rewards(p_token,NULL);
  IF rewards->>'route' IS DISTINCT FROM 'worker' OR jsonb_array_length(rewards->'stickers') IS DISTINCT FROM 12 THEN RETURN jsonb_build_object('route','denied'); END IF;
 ELSE rewards:=jsonb_build_object('stickers','[]'::jsonb);
 END IF;
 RETURN jsonb_build_object('route','worker','library',library||jsonb_build_object('quest_rewards',rewards->'stickers'));
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_private_mixed_library_route(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_mixed_library_route(text) TO pp_worker;
COMMIT;
