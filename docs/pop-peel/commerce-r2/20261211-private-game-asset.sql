-- Read-only game asset authorization. No browser-visible storage key or ticket issuance.
BEGIN;
CREATE FUNCTION public.pp_private_game_asset(p_token text,p_slug text,p_file text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE v_path text; v_asset jsonb; matches bigint;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_slug IS NULL OR p_file IS NULL THEN RETURN jsonb_build_object('route','denied'); END IF;
 IF p_file='index.html' THEN
  v_path:=CASE p_slug WHEN 'game-missing-christmas-star' THEN 'missing-christmas-star/index.html'
   WHEN 'game-great-christmas-game' THEN 'navidad/index.html'
   WHEN 'game-wedding-guest-quest' THEN 'wedding-guest-quest/index.html'
   WHEN 'game-sticker-quest' THEN 'sticker-quest/index.html' END;
 ELSIF p_slug='game-missing-christmas-star' AND p_file IN ('cookie-kitchen.webp','cover.webp','mailroom.webp','star-door.webp','toy-bench.webp','winter-sky.webp') THEN
  v_path:='missing-christmas-star/assets/'||p_file;
 END IF;
 IF v_path IS NULL THEN RETURN jsonb_build_object('route','denied'); END IF;
 SELECT count(*) INTO matches FROM public.shop_checkout_attempts a
 WHERE a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 IF matches=0 THEN RETURN jsonb_build_object('route','legacy'); END IF;
 IF matches<>1 OR NOT EXISTS (
 SELECT 1 FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 JOIN public.shop_order_games g ON g.order_id=o.id
 WHERE o.is_test=false AND o.status IN ('paid','fulfilled') AND a.payment_confirmed_at IS NOT NULL
 AND a.access_revoked_at IS NULL AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
 AND g.game_slug=p_slug
 ) THEN RETURN jsonb_build_object('route','denied'); END IF;
 SELECT jsonb_build_object('key',r.r2_key,'bytes',r.source_bytes,'mime',r.mime_type,'sha256',r.sha256)
 INTO v_asset FROM public.pop_peel_r2_objects r WHERE r.bucket_id='pop-peel-games' AND r.object_path=v_path
 AND r.r2_key='games/'||v_path AND r.status='verified' AND r.verified_at IS NOT NULL
 AND r.source_bytes BETWEEN 12 AND 20971520 AND r.sha256 ~ '^[a-f0-9]{64}$'
 AND (CASE WHEN p_file='index.html' THEN r.mime_type IN ('text/html','text/html; charset=utf-8') ELSE r.mime_type='image/webp' END);
 IF v_asset IS NULL THEN RETURN jsonb_build_object('route','denied'); END IF;
 RETURN jsonb_build_object('route','worker','asset',v_asset);
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_private_game_asset(text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_game_asset(text,text,text) TO pp_worker;
COMMIT;
