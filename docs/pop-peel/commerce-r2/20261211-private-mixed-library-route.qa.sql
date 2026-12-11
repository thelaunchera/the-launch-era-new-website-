-- Isolated rehearsal only; fixture is rolled back before completion.
DO $qa$
DECLARE oid uuid:=gen_random_uuid();tok text:=repeat('M',43);path text;got jsonb;
BEGIN
 IF public.pp_private_mixed_library_route(repeat('N',43))->>'route' IS DISTINCT FROM 'legacy'
 OR public.pp_private_mixed_library_route('invalid')->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Invalid token classification'; END IF;
 BEGIN
 SELECT object_path INTO STRICT path FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-originals' AND status='verified' AND verified_at IS NOT NULL AND r2_key ~ '^originals/catalog/[a-z0-9][a-z0-9_./-]{0,200}[.]png$' AND position('..' in r2_key)=0 LIMIT 1;
 INSERT INTO public.orders(id,status,currency,total_cents,is_test) VALUES(oid,'paid','usd',1296,false);
 INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash) VALUES(oid,gen_random_uuid(),1296,'usd',now(),encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex'));
 INSERT INTO public.shop_order_assets(order_id,public_id,title,storage_path,quantity) VALUES(oid,'qa-mixed-sticker','QA sticker',path,1);
 INSERT INTO public.shop_order_cards(order_id,card_key,design_id,format,language,background_id,recipient,price_cents) VALUES(oid,'qa-card','qa-design','digital','es','qa-bg','QA recipient',100);
 INSERT INTO public.shop_order_planners(order_id,edition,format,is_gift) VALUES(oid,'everyday','full',false);
 INSERT INTO public.shop_order_games(order_id,game_slug,game_title,price_cents) VALUES(oid,'game-missing-christmas-star','QA Christmas',100);
 got:=public.pp_private_mixed_library_route(tok);
 IF got->>'route' IS DISTINCT FROM 'worker' OR jsonb_array_length(got#>'{library,quest_rewards}') IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Ordinary game library mismatch'; END IF;
 INSERT INTO public.shop_order_games(order_id,game_slug,game_title,price_cents) VALUES(oid,'game-sticker-quest','QA Quest',100);
 INSERT INTO public.pp_purchase_bonus_assignments(order_id,resource_key,title,delivery_url) VALUES(oid,'qa-fixture','QA bonus','https://canva.com/qa-fixture');
 got:=public.pp_private_mixed_library_route(tok);
 IF got->>'route' IS DISTINCT FROM 'worker' OR jsonb_array_length(got#>'{library,quest_rewards}') IS DISTINCT FROM 12
 OR jsonb_array_length(got#>'{library,stickers}') IS DISTINCT FROM 1
 OR jsonb_array_length(got#>'{library,cards}') IS DISTINCT FROM 1
 OR jsonb_array_length(got#>'{library,planners}') IS DISTINCT FROM 1
 OR jsonb_array_length(got#>'{library,games}') IS DISTINCT FROM 2
 OR got#>>'{library,bonus,title}' IS DISTINCT FROM 'QA bonus'
 OR got::text LIKE '%originals/%' OR got::text LIKE '%storage_path%' OR got::text LIKE '%order_id%' THEN RAISE EXCEPTION 'Mixed library mismatch'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
 IF public.pp_private_mixed_library_route(tok)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Revoked order misclassified'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=NULL WHERE order_id=oid;
 UPDATE public.orders SET is_test=true WHERE id=oid;
 IF public.pp_private_mixed_library_route(tok)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Test order misclassified'; END IF;
 UPDATE public.orders SET is_test=false,status='pending' WHERE id=oid;
 IF public.pp_private_mixed_library_route(tok)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Pending order misclassified'; END IF;
 UPDATE public.orders SET status='paid' WHERE id=oid;
 INSERT INTO public.shop_order_games(order_id,game_slug,game_title,price_cents) VALUES(oid,'qa-unknown-game','Unknown',100);
 IF public.pp_private_mixed_library_route(tok)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Unknown product disappeared'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='Verified; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.orders WHERE id=oid) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;
