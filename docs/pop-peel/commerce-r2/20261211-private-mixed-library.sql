-- Metadata-only, read-only buyer library for the existing Pop & Peel Worker.
-- Do not route buyers to this contract until planner/game delivery and legacy
-- compatibility pass release QA. No checkout, payment, email or R2 mutation.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_private_order_mixed_library(p_token text)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE
  oid uuid;
  stickers jsonb;
  cards jsonb;
  planners jsonb;
  games jsonb;
  bonus jsonb;
  wedding boolean;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' THEN RETURN NULL; END IF;
  -- Reuse the already deployed paid/free, test-mode, revocation and R2 checks.
  stickers := public.pp_private_order_sticker_library(p_token);
  IF stickers IS NULL OR jsonb_typeof(stickers->'stickers') IS DISTINCT FROM 'array'
     OR jsonb_array_length(stickers->'stickers') IS DISTINCT FROM (stickers->>'sticker_count')::integer
  THEN RETURN NULL; END IF;
  -- The existing gate has already authorized this exact hash. Require a unique
  -- matching attempt; never accept an order ID supplied by the caller.
  BEGIN
    SELECT a.order_id INTO STRICT oid FROM public.shop_checkout_attempts a
    WHERE a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
      AND a.access_revoked_at IS NULL;
  EXCEPTION WHEN no_data_found OR too_many_rows THEN RETURN NULL;
  END;
  SELECT coalesce(jsonb_agg(jsonb_build_object('key',c.card_key,'id',c.design_id,
     'format',c.format,'lang',c.language,'to',c.recipient) ORDER BY c.created_at,c.card_key),'[]'::jsonb)
    INTO cards FROM public.shop_order_cards c WHERE c.order_id=oid;
  SELECT coalesce(jsonb_agg(jsonb_build_object('edition',p.edition,'format',p.format,
     'is_gift',p.is_gift,'title',CASE p.edition
       WHEN 'everyday' THEN 'My Everyday Planner' WHEN 'wellness' THEN 'The Wellness Club'
       WHEN 'creative' THEN 'The Creative Planner' WHEN 'money' THEN 'Money & Goals'
     END) ORDER BY p.edition,p.format),'[]'::jsonb)
    INTO planners FROM public.shop_order_planners p WHERE p.order_id=oid
      AND p.edition IN ('everyday','wellness','creative','money') AND p.format IN ('pdf','full');
  SELECT EXISTS(SELECT 1 FROM public.shop_order_planners p WHERE p.order_id=oid
    AND p.edition='wedding-party-planner' AND p.format='pdf') INTO wedding;
  SELECT coalesce(jsonb_agg(jsonb_build_object('slug',g.game_slug,'title',g.game_title)
    ORDER BY g.created_at,g.game_slug),'[]'::jsonb)
    INTO games FROM public.shop_order_games g WHERE g.order_id=oid
      AND g.game_slug IN ('game-missing-christmas-star','game-great-christmas-game',
                          'game-wedding-guest-quest','game-sticker-quest');
  -- Unknown products must not disappear silently from a buyer library.
  IF (jsonb_array_length(cards)+jsonb_array_length(planners)+jsonb_array_length(games)
       + CASE WHEN wedding THEN 1 ELSE 0 END)
       IS DISTINCT FROM (stickers->>'other_product_count')::integer THEN RETURN NULL; END IF;
  -- A library read must not assign or resend a gift. Return an existing assignment only.
  SELECT jsonb_build_object('resource_key',b.resource_key,'title',b.title,'delivery_url',b.delivery_url)
    INTO bonus FROM public.pp_purchase_bonus_assignments b WHERE b.order_id=oid
      AND b.delivery_url ~ '^https://(canva[.]link|www[.]canva[.]com|canva[.]com)/';
  RETURN jsonb_build_object('stickers',stickers->'stickers','cards',cards,'planners',planners,
    'games',games,'wedding_bundle',wedding,'bonus',bonus,
    'sticker_count',stickers->'sticker_count','other_product_count',stickers->'other_product_count');
END;
$function$;
REVOKE ALL ON FUNCTION public.pp_private_order_mixed_library(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_order_mixed_library(text) TO pp_worker;
COMMIT;
