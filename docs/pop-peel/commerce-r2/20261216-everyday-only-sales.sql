-- Owner instruction 2026-12-16: My Everyday full is the only paid planner for new orders.
-- Preserve historical SKU prices, receipts, entitlements, existing attempts and private files.
-- Exact current production definitions with narrow sale guards; transactional and idempotent.
BEGIN;
CREATE OR REPLACE FUNCTION public.shop_prepare_checkout(p_request uuid, p_singles text[], p_packs text[], p_planners text[], p_expected_total integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
 base jsonb; oid uuid; total integer:=0; lines jsonb:='[]'; cfg jsonb; product jsonb; sku text; ed text; fmt text; price integer; gift jsonb; ready boolean; wanted text[]:=coalesce(p_planners,array[]::text[]);
begin
 if p_request is null or p_expected_total is null or p_expected_total<50 or p_expected_total>99999999 then raise exception 'Invalid quote'; end if;
 if not exists(select 1 from public.studio_settings where key='checkout_enabled' and value='true'::jsonb) then raise exception 'Checkout disabled'; end if;
 if exists(select 1 from unnest(wanted) v where v is distinct from 'everyday-full') then raise exception 'Planner no longer for sale'; end if;
 if cardinality(wanted)>9 or cardinality(wanted)<>(select count(distinct v) from unnest(wanted) v) or exists(select 1 from unnest(wanted) v where v is null or v !~ '^(collection|(everyday|wellness|creative|money)-(pdf|full))$') then raise exception 'Invalid planners'; end if;
 if 'collection'=any(wanted) and cardinality(wanted)>1 then raise exception 'Collection already includes all planners'; end if;
 if exists(select 1 from unnest(wanted) x where x like '%-pdf' and (replace(x,'-pdf','-full'))=any(wanted)) then raise exception 'Duplicate planner edition'; end if;
 ready:=public.shop_planner_delivery_ready();
 if cardinality(wanted)>0 and not ready then raise exception 'Planner delivery unavailable'; end if;
 select value into cfg from public.studio_settings where key='pop_peel_planner_commerce_draft' for share;
 if cardinality(coalesce(p_singles,array[]::text[]))+cardinality(coalesce(p_packs,array[]::text[]))>0 then
  base:=public.shop_prepare_checkout(p_request,p_singles,p_packs);
  oid:=(base->>'order_id')::uuid; total:=(base->>'total')::int; lines:=base->'lines';
 else
  if cardinality(wanted)=0 then raise exception 'Empty selection'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
  if exists(select 1 from public.shop_checkout_attempts where checkout_request_id=p_request) then raise exception 'Request already used'; end if;
  insert into public.orders(total_cents,currency,status) values(p_expected_total,'USD','pending') returning id into oid;
  insert into public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents) values(oid,p_request,p_expected_total);
 end if;
 foreach sku in array wanted loop
  if sku='collection' then
   price:=(cfg->>'bundle_cents')::int;
   if price is null or price<50 or price>999999 then raise exception 'Invalid planner price'; end if;
   insert into public.shop_order_planners(order_id,edition,format) select oid,v,'full' from unnest(array['everyday','wellness','creative','money']) v;
   product:=jsonb_build_object('name','Pop & Peel - Complete planner collection');
  else
   ed:=split_part(sku,'-',1);fmt:=split_part(sku,'-',2); 
   if ready and exists(select 1 from jsonb_array_elements(coalesce(cfg->'gifts','[]'::jsonb)) v where v->>'pack_slug'=any(coalesce(p_packs,array[]::text[])) and v->>'planner_id'=ed and (v->>'format'=fmt or v->>'format'='full')) then raise exception 'Planner already included as a gift; remove paid duplicate';end if;
   select v into product from jsonb_array_elements(cfg->'products') v where v->>'id'=ed;
   if product is null then raise exception 'Planner unavailable'; end if;
   price:=(product->>(case when fmt='full' then 'full_cents' else 'pdf_cents' end))::int;
   if price is null or price<50 or price>999999 then raise exception 'Invalid planner price'; end if;
   insert into public.shop_order_planners(order_id,edition,format) values(oid,ed,fmt);
   product:=jsonb_build_object('name',(product->>'name')||case when fmt='full' then ' - Premium' else ' - PDF' end);
  end if;
  total:=total+price;
  lines:=lines||jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('name',product->>'name','amount',price,'image_url',case when sku<>'collection' then 'https://thelaunchera.com/pop-and-peel/planners/previews/'||ed||'-preview-approved.jpg' else null end)));
  insert into public.order_items(order_id,product_name,quantity,unit_price_cents) values(oid,product->>'name',1,price);
 end loop;
 if ready then
  for gift in select v from jsonb_array_elements(coalesce(cfg->'gifts','[]'::jsonb)) v where v->>'pack_slug'=any(coalesce(p_packs,array[]::text[])) loop
   ed:=gift->>'planner_id';fmt:=gift->>'format';
   if ed in ('everyday','wellness','creative','money') and fmt in ('pdf','full') then
    insert into public.shop_order_planners(order_id,edition,format,is_gift) values(oid,ed,fmt,true)
    on conflict(order_id,edition) do update set format=case when excluded.format='full' then 'full' else shop_order_planners.format end;
   end if;
  end loop;
 end if;
 if total<>p_expected_total or total<50 or total>99999999 then raise exception 'Price changed; review bag'; end if;
 update public.orders set total_cents=total where id=oid;
 update public.shop_checkout_attempts set expected_total_cents=total where order_id=oid;
 return jsonb_build_object('order_id',oid,'total',total,'lines',lines);
end $function$;

CREATE OR REPLACE FUNCTION public.pp_prepare_live_checkout(p_request uuid, p_singles text[], p_packs text[], p_cards jsonb, p_planners text[], p_expected_total integer, p_games text[], p_promo_code text, p_wedding boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE q jsonb; oid uuid; a public.shop_checkout_attempts%ROWTYPE; o public.orders%ROWTYPE;
BEGIN
 IF p_request IS NULL OR p_wedding IS NULL OR p_expected_total IS NULL OR p_expected_total < 89 OR p_expected_total > 100000 THEN
   RAISE EXCEPTION 'Invalid live checkout';
 END IF;
 IF p_wedding OR EXISTS(SELECT 1 FROM unnest(coalesce(p_planners,ARRAY[]::text[])) v WHERE v IS DISTINCT FROM 'everyday-full') THEN RAISE EXCEPTION 'Planner no longer for sale'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text, 0));
 IF EXISTS (SELECT 1 FROM public.shop_checkout_attempts WHERE checkout_request_id = p_request) THEN
   RAISE EXCEPTION 'Request already used';
 END IF;
 IF p_wedding THEN
   IF cardinality(coalesce(p_games, ARRAY[]::text[])) > 0 THEN RAISE EXCEPTION 'Invalid wedding selection'; END IF;
   q := public.shop_prepare_wedding_bundle_checkout(p_request,p_singles,p_packs,p_cards,p_planners,p_expected_total,p_promo_code);
 ELSE
   q := public.shop_prepare_mixed_checkout(p_request,p_singles,p_packs,p_cards,p_planners,p_expected_total,p_games,p_promo_code);
 END IF;
 oid := (q->>'order_id')::uuid;
 SELECT * INTO o FROM public.orders WHERE id=oid FOR UPDATE;
 SELECT * INTO a FROM public.shop_checkout_attempts WHERE order_id=oid FOR UPDATE;
 IF o.id IS NULL OR a.order_id IS NULL OR a.checkout_request_id IS DISTINCT FROM p_request
   OR o.is_test IS DISTINCT FROM false OR o.status IS DISTINCT FROM 'pending'
   OR o.stripe_checkout_session_id IS NOT NULL OR a.stripe_session_id IS NOT NULL
   OR o.total_cents IS DISTINCT FROM a.expected_total_cents
   OR o.total_cents IS DISTINCT FROM (q->>'total')::integer
   OR o.total_cents < 89 OR o.total_cents > 100000
   OR lower(o.currency) IS DISTINCT FROM 'usd' OR lower(a.currency) IS DISTINCT FROM 'usd'
 THEN RAISE EXCEPTION 'Live checkout integrity mismatch'; END IF;
 RETURN q;
END;
$function$;

CREATE OR REPLACE FUNCTION public.pp_planner_test_quote(p_code text, p_planners text[], p_total integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE plan jsonb; total integer; n integer;
BEGIN
 n:=cardinality(p_planners);
 IF p_code IS DISTINCT FROM 'PLANNERTEST100' OR n IS NULL OR n NOT BETWEEN 1 AND 4 OR p_total IS NULL OR EXISTS(SELECT 1 FROM unnest(p_planners) x WHERE x IS NULL OR x IS DISTINCT FROM 'everyday-full') OR (SELECT count(DISTINCT x) FROM unnest(p_planners) x)<>n THEN RETURN '{"valid":false}'::jsonb; END IF;
 SELECT x INTO plan FROM public.studio_settings s CROSS JOIN LATERAL jsonb_array_elements(s.value) x WHERE s.key='pop_peel_discount_plans' AND x->>'code'=p_code AND x->>'status'='active' AND x->>'voided'='false' LIMIT 1;
 IF plan IS NULL OR plan->>'scope' IS DISTINCT FROM 'selected_planners' OR plan->>'kind' IS DISTINCT FROM 'Porcentaje' OR plan->>'amount' IS DISTINCT FROM '100' OR plan->>'max_uses' IS DISTINCT FROM '1' OR NOT (plan->'target_ids' @> to_jsonb(p_planners)) OR EXISTS(SELECT 1 FROM public.shop_promotion_redemptions WHERE promotion_code=p_code AND (status='used' OR (status='reserved' AND expires_at>now()))) THEN RETURN '{"valid":false}'::jsonb; END IF;
 SELECT sum((public.pp_public_checkout_catalog()->'planner_prices'->'prices'->>x)::integer) INTO total FROM unnest(p_planners) x;
 IF total IS DISTINCT FROM p_total OR total<89 THEN RETURN '{"valid":false}'::jsonb; END IF;
 RETURN jsonb_build_object('valid',true,'code',p_code,'total_cents',0,'discount_cents',total,'amount',100);
END $function$;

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
  'cover_url',CASE WHEN p->>'cover' ~ '^/[A-Za-z0-9_./?=&-]+$' THEN 'https://thelaunchera.com'||(p->>'cover') ELSE '' END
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
$function$;

UPDATE public.studio_settings SET value='false'::jsonb WHERE key='pop_peel_wedding_bundle_sales_enabled' AND value='true'::jsonb;

DO $qa$ DECLARE sku text; BEGIN
 IF public.pp_public_checkout_catalog()->'planner_prices'->'available_skus' IS DISTINCT FROM '["everyday-full"]'::jsonb OR public.pp_public_checkout_catalog()->'planner_prices'->>'wedding_bundle_enabled' IS DISTINCT FROM 'false' OR (public.pp_public_checkout_catalog()->'planner_prices'->'prices'->>'everyday-full')::int<>799 THEN RAISE EXCEPTION 'Planner availability verification failed'; END IF;
 IF public.pp_planner_test_quote('PLANNERTEST100',ARRAY['wellness-full'],799)->>'valid' IS DISTINCT FROM 'false' THEN RAISE EXCEPTION 'Retired planner quote allowed'; END IF;
 FOREACH sku IN ARRAY ARRAY['wellness-full','creative-full','money-full','collection','everyday-pdf','wedding-party-bundle'] LOOP
 BEGIN
 PERFORM public.pp_prepare_live_checkout('00000000-0000-4000-8000-000000000000'::uuid,ARRAY[]::text[],ARRAY[]::text[],'[]'::jsonb,ARRAY[sku],799,ARRAY[]::text[],'',sku='wedding-party-bundle');
 RAISE EXCEPTION 'Retired planner unexpectedly allowed';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'Planner no longer for sale' THEN RAISE; END IF; END;
 END LOOP;
 END $qa$;
COMMIT;
