-- Rehearsal only; fixture never persists.
DO $qa$
DECLARE oid uuid:=gen_random_uuid(); tok text:=repeat('J',43); unknown_tok text:=repeat('K',43); got jsonb;
BEGIN
 IF public.pp_private_quest_rewards(unknown_tok,NULL)->>'route' IS DISTINCT FROM 'legacy' OR public.pp_private_quest_rewards(unknown_tok,'outside-collection')->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Legacy or allowlist failure'; END IF;
 BEGIN
 INSERT INTO public.orders(id,status,currency,total_cents,is_test) VALUES(oid,'paid','usd',500,false);
 INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash)
 VALUES(oid,gen_random_uuid(),500,'usd',now(),encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex'));
 INSERT INTO public.shop_order_games(order_id,game_slug,game_title,price_cents) VALUES(oid,'game-great-christmas-game','QA Christmas',500);
 IF public.pp_private_quest_rewards(tok,NULL)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Unowned quest'; END IF;
 INSERT INTO public.shop_order_games(order_id,game_slug,game_title,price_cents) VALUES(oid,'game-sticker-quest','QA Quest',500);
 got:=public.pp_private_quest_rewards(tok,NULL);
 IF got->>'route' IS DISTINCT FROM 'worker' OR jsonb_array_length(got->'stickers') IS DISTINCT FROM 12 OR got::text LIKE '%originals/%' THEN RAISE EXCEPTION 'Reward list failed'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(got->'stickers') AS item WHERE public.pp_private_quest_rewards(tok,item->>'id')#>>'{asset,mime}' IS DISTINCT FROM 'image/png') THEN RAISE EXCEPTION 'Reward entitlement failed'; END IF;
 IF public.pp_private_quest_rewards(tok,'../outside.png')->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Outside collection'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
 IF public.pp_private_quest_rewards(tok,NULL)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Revoked reward access'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=NULL WHERE order_id=oid;
 UPDATE public.orders SET is_test=true WHERE id=oid;
 IF public.pp_private_quest_rewards(tok,NULL)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Test reward access'; END IF;
 UPDATE public.orders SET is_test=false,status='pending' WHERE id=oid;
 IF public.pp_private_quest_rewards(tok,NULL)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Pending reward access'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='Fixture verified; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.orders WHERE id=oid) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;
