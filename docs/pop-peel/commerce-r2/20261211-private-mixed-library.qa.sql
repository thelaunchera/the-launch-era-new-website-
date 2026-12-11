-- Run ONLY on the isolated Pop & Peel rehearsal database, never production.
-- The successful fixture ends in a subtransaction rollback; failures abort.
DO $qa$
DECLARE
  oid uuid := gen_random_uuid();
  tok text := repeat('Q',43);
  path text;
  actual jsonb;
BEGIN
  IF current_database() IS NULL THEN RAISE EXCEPTION 'Database unavailable'; END IF;
  BEGIN
    SELECT r.object_path INTO STRICT path FROM public.pop_peel_r2_objects r
    WHERE r.bucket_id='pop-peel-originals' AND r.status='verified' AND r.verified_at IS NOT NULL
      AND (r.r2_key ~ '^originals/catalog/[a-z0-9][a-z0-9_./-]{0,200}\.png$'
           OR r.r2_key ~ '^originals/recovered-lab/[0-9a-f]{64}\.png$')
      AND position('..' in r.r2_key)=0 LIMIT 1;
    INSERT INTO public.orders(id,status,currency,total_cents,is_test)
      VALUES(oid,'paid','usd',1296,false);
    INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,
      currency,payment_confirmed_at,access_token_hash)
      VALUES(oid,gen_random_uuid(),1296,'usd',now(),encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex'));
    INSERT INTO public.shop_order_assets(order_id,public_id,title,storage_path,quantity)
      VALUES(oid,'qa-mixed-sticker','QA sticker',path,1);
    INSERT INTO public.shop_order_cards(order_id,card_key,design_id,format,language,background_id,recipient,price_cents)
      VALUES(oid,'qa-card','qa-design','digital','es','qa-bg','QA recipient',100);
    INSERT INTO public.shop_order_planners(order_id,edition,format,is_gift)
      VALUES(oid,'everyday','full',false);
    INSERT INTO public.shop_order_games(order_id,game_slug,game_title,price_cents)
      VALUES(oid,'game-missing-christmas-star','QA game',100);
    actual := public.pp_private_order_mixed_library(tok);
    IF actual IS NULL OR jsonb_array_length(actual->'stickers') IS DISTINCT FROM 1
      OR jsonb_array_length(actual->'cards') IS DISTINCT FROM 1
      OR jsonb_array_length(actual->'planners') IS DISTINCT FROM 1
      OR jsonb_array_length(actual->'games') IS DISTINCT FROM 1
      OR actual#>>'{cards,0,lang}' IS DISTINCT FROM 'es'
      OR actual#>>'{planners,0,format}' IS DISTINCT FROM 'full'
      OR actual#>>'{games,0,slug}' IS DISTINCT FROM 'game-missing-christmas-star'
      OR actual->'bonus' IS DISTINCT FROM 'null'::jsonb
      OR actual ? 'order_id' OR actual::text LIKE '%r2_key%'
      OR actual::text LIKE '%storage_path%' THEN RAISE EXCEPTION 'Mixed library mismatch'; END IF;
    IF EXISTS(SELECT 1 FROM public.pp_purchase_bonus_assignments WHERE order_id=oid)
      THEN RAISE EXCEPTION 'Read created a bonus'; END IF;
    INSERT INTO public.pp_purchase_bonus_assignments(order_id,resource_key,title,delivery_url)
      VALUES(oid,'qa-fixture','QA bonus','https://canva.com/qa-fixture');
    actual := public.pp_private_order_mixed_library(tok);
    IF actual#>>'{bonus,title}' IS DISTINCT FROM 'QA bonus' THEN RAISE EXCEPTION 'Bonus missing'; END IF;
    IF public.pp_private_order_mixed_library(repeat('Z',43)) IS NOT NULL THEN RAISE EXCEPTION 'Unknown token allowed'; END IF;
    UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
    IF public.pp_private_order_mixed_library(tok) IS NOT NULL THEN RAISE EXCEPTION 'Revoked token allowed'; END IF;
    UPDATE public.shop_checkout_attempts SET access_revoked_at=NULL WHERE order_id=oid;
    UPDATE public.orders SET is_test=true WHERE id=oid;
    IF public.pp_private_order_mixed_library(tok) IS NOT NULL THEN RAISE EXCEPTION 'Test order allowed'; END IF;
    UPDATE public.orders SET is_test=false,status='pending' WHERE id=oid;
    IF public.pp_private_order_mixed_library(tok) IS NOT NULL THEN RAISE EXCEPTION 'Pending order allowed'; END IF;
    UPDATE public.orders SET status='paid' WHERE id=oid;
    UPDATE public.shop_order_assets SET storage_path='qa-unverified-object' WHERE order_id=oid;
    IF public.pp_private_order_mixed_library(tok) IS NOT NULL THEN RAISE EXCEPTION 'Missing sticker accepted'; END IF;
    UPDATE public.shop_order_assets SET storage_path=path WHERE order_id=oid;
    INSERT INTO public.shop_order_games(order_id,game_slug,game_title,price_cents)
      VALUES(oid,'qa-unknown-game','Unknown',100);
    IF public.pp_private_order_mixed_library(tok) IS NOT NULL THEN RAISE EXCEPTION 'Unknown entitlement silently dropped'; END IF;
    RAISE EXCEPTION USING ERRCODE='PZ001', MESSAGE='Fixture verified; rollback';
  EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
  END;
  IF EXISTS(SELECT 1 FROM public.orders WHERE id=oid) THEN RAISE EXCEPTION 'Fixture was not rolled back'; END IF;
END;
$qa$;
