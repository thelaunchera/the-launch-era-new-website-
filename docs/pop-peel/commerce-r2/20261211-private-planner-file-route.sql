-- Buyer planner dispatch: never fall back for a token known to Neon.
BEGIN;
CREATE FUNCTION public.pp_private_planner_file_route(p_token text,p_file text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE asset jsonb; matches bigint;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_file IS NULL OR
    p_file !~ '^((everyday|wellness|creative|money)_planner_(en|es)[.]pdf|(everyday|wellness|creative|money)_stickers_(en|es)[.]png|wedding-party-planner-(digital|printable)[.]pdf)$'
 THEN RETURN jsonb_build_object('route','denied'); END IF;
 SELECT count(*) INTO matches FROM public.shop_checkout_attempts a
 WHERE a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 IF matches=0 THEN RETURN jsonb_build_object('route','legacy'); END IF;
 IF matches<>1 THEN RETURN jsonb_build_object('route','denied'); END IF;
 asset:=public.pp_private_planner_file(p_token,p_file);
 IF asset IS NULL THEN RETURN jsonb_build_object('route','denied'); END IF;
 RETURN jsonb_build_object('route','worker','asset',asset);
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_private_planner_file_route(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_planner_file_route(text,text) TO pp_worker;
COMMIT;
