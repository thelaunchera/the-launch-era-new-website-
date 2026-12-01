-- Keep the Wedding & Party bundle entitlement in the same private order library as planners.
-- The buyer receives both PDFs through the bundle entitlement; Wedding Guest Quest stays bundle-only.
alter table public.shop_order_planners
  drop constraint if exists shop_order_planners_edition_check;
alter table public.shop_order_planners
  add constraint shop_order_planners_edition_check
  check (edition = any (array['everyday','wellness','creative','money','wedding-party-planner']::text[]));

create or replace function public.shop_prepare_wedding_bundle_checkout(
  p_request uuid, p_singles text[], p_packs text[], p_cards jsonb,
  p_planners text[], p_expected_total integer
) returns jsonb
language plpgsql security definer
set search_path to 'public','pg_temp'
as $function$
declare
  cfg jsonb; product jsonb; verification jsonb; base jsonb;
  v_order_id uuid; bundle_price integer; sticker_total integer; pdf_total integer; game_total integer;
  other_planners text[]:=coalesce(p_planners,array[]::text[]); has_other boolean; v_total integer;
  lines jsonb:='[]'::jsonb;
begin
  if p_request is null or p_expected_total is null or p_expected_total<50 or p_expected_total>99999999
     or not ('wedding-party-bundle'=any(other_planners))
     or (select count(*) from unnest(other_planners) x where x='wedding-party-bundle')<>1 then
    raise exception 'Invalid Wedding bundle quote';
  end if;
  if not exists(select 1 from public.studio_settings where key='checkout_enabled' and value='true'::jsonb) then raise exception 'Checkout disabled'; end if;
  if not exists(select 1 from public.studio_settings where key='pop_peel_wedding_bundle_sales_enabled' and value='true'::jsonb) then raise exception 'Wedding bundle sales are not enabled'; end if;
  select value into verification from public.studio_settings where key='pop_peel_wedding_bundle_asset_verification';
  if verification->>'status' is distinct from 'verified' or verification->>'bundle_components_verified' is distinct from 'true'
     or (verification->>'sticker_count')::integer is distinct from 20 or (verification->>'stickers_verified_in_r2')::integer is distinct from 20 then
    raise exception 'Wedding bundle assets are not verified';
  end if;
  select value into cfg from public.studio_settings where key='pop_peel_games_catalog';
  select value into product from jsonb_array_elements(coalesce(cfg->'products','[]'::jsonb)) where value->>'sku'='game-wedding-guest-quest';
  bundle_price:=nullif(product->>'bundle_price_cents','')::integer;
  if product is null or product->>'bundle_only' is distinct from 'true' or bundle_price is null or bundle_price<50 or bundle_price>999999 then
    raise exception 'Wedding bundle price changed; review your bag';
  end if;
  select count(*) into sticker_total from public.shop_catalog c join public.stickers s on s.slug=c.public_id
  where s.collection_id='3312b51d-6b4b-42e7-842a-831a6e5c22be' and s.status='ready' and c.published and c.sale_enabled and c.original_verified
    and exists(select 1 from public.pop_peel_r2_objects r where r.bucket_id='pop-peel-originals' and r.status='verified' and r.r2_key='originals/'||c.storage_path);
  if sticker_total<>20 then raise exception 'Wedding sticker delivery is incomplete'; end if;
  select count(*) into pdf_total from public.pop_peel_r2_objects where bucket_id='pop-peel-planner-delivery' and status='verified'
    and r2_key in ('planner-delivery/wedding-party-planner/v1/wedding-party-planner-digital.pdf','planner-delivery/wedding-party-planner/v1/wedding-party-planner-printable.pdf');
  if pdf_total<>2 then raise exception 'Wedding planner PDFs are not ready'; end if;
  select count(*) into game_total from public.pop_peel_r2_objects where bucket_id='pop-peel-games' and status='verified' and r2_key='games/wedding-guest-quest/index.html';
  if game_total<>1 then raise exception 'Wedding Guest Quest is not ready'; end if;

  has_other:=coalesce(cardinality(p_singles),0)>0 or coalesce(cardinality(p_packs),0)>0
    or jsonb_array_length(coalesce(p_cards,'[]'::jsonb))>0 or cardinality(other_planners)>1;
  other_planners:=array_remove(other_planners,'wedding-party-bundle');
  if has_other then
    base:=public.shop_prepare_mixed_checkout(p_request,p_singles,p_packs,coalesce(p_cards,'[]'::jsonb),other_planners,p_expected_total-bundle_price);
    v_order_id:=(base->>'order_id')::uuid;
    v_total:=(base->>'total')::integer+bundle_price;
    lines:=coalesce(base->'lines','[]'::jsonb);
  else
    perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
    if exists(select 1 from public.shop_checkout_attempts a where a.checkout_request_id=p_request) then raise exception 'Request already used'; end if;
    v_order_id:=gen_random_uuid();v_total:=bundle_price;
    insert into public.orders(id,total_cents,currency,status) values(v_order_id,v_total,'USD','pending');
    insert into public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency) values(v_order_id,p_request,v_total,'usd');
  end if;
  if v_total<>p_expected_total or v_total<89 or v_total>100000 then raise exception 'Price changed; review your bag'; end if;
  insert into public.shop_order_games(order_id,game_slug,game_title,price_cents)
    values(v_order_id,'game-wedding-guest-quest',coalesce(product->>'name_en','The Wedding Guest Quest'),bundle_price);
  insert into public.shop_order_planners(order_id,edition,format,is_gift)
    values(v_order_id,'wedding-party-planner','pdf',false);
  insert into public.shop_order_assets(order_id,public_id,title,storage_path,quantity)
    select v_order_id,c.public_id,c.title,c.storage_path,1 from public.shop_catalog c
    join public.stickers s on s.slug=c.public_id
    where s.collection_id='3312b51d-6b4b-42e7-842a-831a6e5c22be' and s.status='ready' and c.published and c.sale_enabled and c.original_verified
    order by c.public_id;
  insert into public.order_items(order_id,product_name,quantity,unit_price_cents) values(v_order_id,'The Wedding & Party Collection',1,bundle_price);
  lines:=coalesce(lines,'[]'::jsonb)||jsonb_build_array(jsonb_build_object('name','The Wedding & Party Collection','amount',bundle_price));
  if has_other then
    update public.orders o set total_cents=v_total where o.id=v_order_id;
    update public.shop_checkout_attempts a set expected_total_cents=v_total where a.order_id=v_order_id;
  end if;
  return jsonb_build_object('order_id',v_order_id,'total',v_total,'lines',lines);
end;
$function$;

-- Studio admins only: this is protected by the existing studio_admin_access RLS policy.
do $ begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='studio_settings'
  ) then
    alter publication supabase_realtime add table public.studio_settings;
  end if;
end $;
