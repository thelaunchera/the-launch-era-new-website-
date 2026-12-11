-- Isolated rehearsal only. No real customer, payment or email; roll back fixture.
DO $qa$
DECLARE oid uuid:=gen_random_uuid(); tok text:=repeat('G',43); absent text:=repeat('H',43); got jsonb;
BEGIN
 IF public.pp_private_game_asset(absent,'game-missing-christmas-star','index.html')->>'route' IS DISTINCT FROM 'legacy'
 OR public.pp_private_game_asset(absent,'bad','index.html')->>'route' IS DISTINCT FROM 'denied'
 OR public.pp_private_game_asset(absent,'game-missing-christmas-star','../index.html')->>'route' IS DISTINCT FROM 'denied'
 THEN RAISE EXCEPTION 'Invalid/legacy classification mismatch'; END IF;
 BEGIN
 INSERT INTO public.orders(id,status,currency,total_cents,is_test) VALUES(oid,'paid','usd',500,false);
 INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash)
 VALUES(oid,gen_random_uuid(),500,'usd',now(),encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex'));
 INSERT INTO public.shop_order_games(order_id,game_slug,game_title,price_cents) VALUES(oid,'game-missing-christmas-star','QA game',100);
 got:=public.pp_private_game_asset(tok,'game-missing-christmas-star','index.html');
 IF got->>'route' IS DISTINCT FROM 'worker' OR got#>>'{asset,key}' IS DISTINCT FROM 'games/missing-christmas-star/index.html' THEN RAISE EXCEPTION 'Game authorization failed'; END IF;
 IF public.pp_private_game_asset(tok,'game-missing-christmas-star','cookie-kitchen.webp')#>>'{asset,mime}' IS DISTINCT FROM 'image/webp'
 OR public.pp_private_game_asset(tok,'game-great-christmas-game','index.html')->>'route' IS DISTINCT FROM 'denied'
 OR public.pp_private_game_asset(tok,'game-missing-christmas-star','other.webp')->>'route' IS DISTINCT FROM 'denied'
 THEN RAISE EXCEPTION 'Game scope failed'; END IF;
 INSERT INTO public.shop_order_games(order_id,game_slug,game_title,price_cents) VALUES
 (oid,'game-great-christmas-game','QA Christmas',100),(oid,'game-wedding-guest-quest','QA Wedding',100),(oid,'game-sticker-quest','QA Sticker Quest',100);
 IF EXISTS(SELECT 1 FROM unnest(ARRAY['game-missing-christmas-star','game-great-christmas-game','game-wedding-guest-quest','game-sticker-quest']) s
 WHERE public.pp_private_game_asset(tok,s,'index.html')->>'route' IS DISTINCT FROM 'worker')
 THEN RAISE EXCEPTION 'Four game contract failed'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
 IF public.pp_private_game_asset(tok,'game-missing-christmas-star','index.html')->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Revocation bypass'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=NULL WHERE order_id=oid;
 UPDATE public.orders SET is_test=true WHERE id=oid;
 IF public.pp_private_game_asset(tok,'game-missing-christmas-star','index.html')->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Test bypass'; END IF;
 UPDATE public.orders SET is_test=false,status='pending' WHERE id=oid;
 IF public.pp_private_game_asset(tok,'game-missing-christmas-star','index.html')->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Pending bypass'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='Fixture verified; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.orders WHERE id=oid) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;
