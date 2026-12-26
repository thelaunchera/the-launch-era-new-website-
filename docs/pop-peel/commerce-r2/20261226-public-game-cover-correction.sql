CREATE OR REPLACE FUNCTION public.pp_public_checkout_catalog()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE shop_enabled boolean; cards jsonb; planners jsonb; games jsonb;
        prices jsonb:='{}'::jsonb; product jsonb; wedding_price integer; published_games jsonb;
BEGIN
 SELECT coalesce(value='true'::jsonb,false) INTO shop_enabled FROM public.studio_settings WHERE key='checkout_enabled';
 SELECT value INTO cards FROM public.studio_settings WHERE key='pop_peel_card_pricing';
 SELECT value INTO planners FROM public.studio_settings WHERE key='pop_peel_planner_commerce_draft';
 SELECT value INTO games FROM public.studio_settings WHERE key='pop_peel_games_catalog';
 FOR product IN SELECT value FROM jsonb_array_elements(coalesce(planners->'products','[]'::jsonb)) LOOP
   IF product->>'id' IN ('everyday','wellness','creative','money') THEN
      prices:=prices||jsonb_build_object(product->>'id'||'-pdf',(product->>'pdf_cents')::integer,
                                          product->>'id'||'-full',(product->>'full_cents')::integer);
   END IF;
 END LOOP;
 SELECT (value->>'bundle_price_cents')::integer INTO wedding_price
 FROM jsonb_array_elements(coalesce(games->'products','[]'::jsonb))
 WHERE value->>'sku'='game-wedding-guest-quest' AND value->>'bundle_only'='true' LIMIT 1;
 prices:=prices||jsonb_build_object('collection',(planners->>'bundle_cents')::integer,'wedding-party-bundle',wedding_price);
 SELECT coalesce(jsonb_agg(jsonb_build_object(
  'id',p->>'id','sku',p->>'sku','name_en',p->>'name_en','name_es',p->>'name_es',
  'description_en',p->>'description_en','description_es',p->>'description_es',
  'price_cents',(p->>'price_cents')::integer,
  'cover_url',CASE p->>'sku' WHEN 'game-great-christmas-game' THEN 'https://thelaunchera.com/pop-and-peel/assets/great-christmas-game-cover.svg?v=20261201-3' WHEN 'game-missing-christmas-star' THEN 'https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-cover?slug=game-missing-christmas-star&v=20261201-3' WHEN 'game-sticker-quest' THEN 'https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-cover?slug=game-sticker-quest' WHEN 'game-wedding-guest-quest' THEN 'https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-commerce/game-cover?slug=game-wedding-guest-quest' ELSE '' END
 ) ORDER BY p->>'sku'),'[]'::jsonb) INTO published_games
 FROM jsonb_array_elements(coalesce(games->'products','[]'::jsonb)) p
 WHERE p->>'published'='true' AND p->>'sale_enabled'='true'
   AND p->>'bundle_only' IS DISTINCT FROM 'true'
   AND p->>'sku' ~ '^game-[a-z0-9_-]+$';
 RETURN jsonb_build_object(
  'status',jsonb_build_object('checkout_enabled',coalesce(shop_enabled,false)),
  'card_prices',jsonb_build_object('currency','usd','checkout_enabled',coalesce(shop_enabled,false) AND coalesce((cards->>'checkout_enabled')::boolean,false),'prices',coalesce(cards->'prices','{}'::jsonb)),
  'planner_prices',jsonb_build_object('currency','usd','checkout_enabled',coalesce(shop_enabled,false) AND coalesce((planners->>'checkout_enabled')::boolean,false),'wedding_bundle_enabled',coalesce((SELECT value='true'::jsonb FROM public.studio_settings WHERE key='pop_peel_wedding_bundle_sales_enabled'),false),'prices',prices,'available_skus',jsonb_build_array('everyday-full'),'gifts',coalesce(planners->'gifts','[]'::jsonb)),
  'game_prices',jsonb_build_object('currency','usd','checkout_enabled',coalesce(shop_enabled,false),'products',published_games)
 );
END;
$function$
;
