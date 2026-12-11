-- Rehearsal only; synthetic data and rollback even when successful.
DO $qa$ BEGIN
 BEGIN
 DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); ca uuid:=gen_random_uuid(); cb uuid:=gen_random_uuid(); tok text:=repeat('Q',43); src text:=repeat('S',43); bad text:=repeat('T',43); p text:='qa-planner-'||gen_random_uuid()::text; g uuid; j jsonb;
 BEGIN
 INSERT INTO public.customers(id,email) VALUES(ca,ca::text||'@example.invalid'),(cb,cb::text||'@example.invalid');
 INSERT INTO public.orders(id,customer_id,status,currency,total_cents,is_test) VALUES(a,ca,'paid','usd',799,false),(b,ca,'paid','usd',100,false),(c,cb,'paid','usd',100,false);
 INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash) SELECT o,gen_random_uuid(),100,'usd',now(),encode(extensions.digest(convert_to(t,'UTF8'),'sha256'),'hex') FROM (VALUES(a,tok),(b,src),(c,bad)) v(o,t);
 INSERT INTO public.shop_order_planners(order_id,edition,format,is_gift) VALUES(a,'everyday','full',false);
 INSERT INTO public.pop_peel_r2_objects(bucket_id,object_path,r2_key,source_bytes,mime_type,sha256,status,verified_at) VALUES('pop-peel-originals',p,'originals/catalog/'||p||'.png',100,'image/png',repeat('a',64),'verified',now());
 INSERT INTO public.shop_order_assets(order_id,public_id,title,storage_path) VALUES(b,'qa-sticker-a','Fixture A',p),(b,'qa-sticker-b','Fixture B',p),(c,'qa-sticker-a','Other fixture',p);
 IF public.pp_planner_owned_stickers(tok,'everyday','2027.1',src,'',1) IS NOT NULL THEN RAISE EXCEPTION 'No grant'; END IF;
 INSERT INTO public.pp_planner_engine_grants(order_id,edition,version) VALUES(a,'everyday','2027.1') RETURNING id INTO g;
 j:=public.pp_planner_owned_stickers(tok,'everyday','2027.1',src,'',1);
 IF j->'items'->0->>'id' IS DISTINCT FROM 'qa-sticker-a' OR j->>'next' IS DISTINCT FROM 'qa-sticker-a' OR (j->'items'->0) ? 'key' THEN RAISE EXCEPTION 'List pagination'; END IF;
 j:=public.pp_planner_owned_stickers(tok,'everyday','2027.1',src,'qa-sticker-a',1);
 IF j->'items'->0->>'id' IS DISTINCT FROM 'qa-sticker-b' OR j->'next' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'Second page'; END IF;
 j:=public.pp_planner_owned_sticker_asset(tok,'everyday','2027.1',src,'qa-sticker-a');
 IF j->>'key' IS DISTINCT FROM 'originals/catalog/'||p||'.png' OR j->>'sha256' IS DISTINCT FROM repeat('a',64) THEN RAISE EXCEPTION 'Verified asset'; END IF;
 IF public.pp_planner_owned_sticker_asset(tok,'everyday','2027.1',bad,'qa-sticker-a') IS NOT NULL OR public.pp_planner_owned_sticker_asset(tok,'everyday','2027.1',src,'not-owned') IS NOT NULL OR public.pp_planner_owned_stickers(tok,'money','2027.1',src,'',1) IS NOT NULL OR public.pp_planner_owned_stickers(tok,'everyday','2027.1',src,'',51) IS NOT NULL THEN RAISE EXCEPTION 'Scope'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=b;
 IF public.pp_planner_owned_sticker_asset(tok,'everyday','2027.1',src,'qa-sticker-a') IS NOT NULL THEN RAISE EXCEPTION 'Source revocation'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=NULL WHERE order_id=b;
 UPDATE public.pop_peel_r2_objects SET status='failed' WHERE object_path=p;
 IF public.pp_planner_owned_stickers(tok,'everyday','2027.1',src,'',1) IS NOT NULL OR public.pp_planner_owned_sticker_asset(tok,'everyday','2027.1',src,'qa-sticker-a') IS NOT NULL THEN RAISE EXCEPTION 'Unverified R2'; END IF;
 UPDATE public.pp_planner_engine_grants SET revoked_at=now() WHERE id=g;
 IF public.pp_planner_owned_stickers(tok,'everyday','2027.1',src,'',1) IS NOT NULL THEN RAISE EXCEPTION 'Grant revocation'; END IF;
 IF has_function_privilege('pp_worker','public.pp_planner_sticker_source_order(text,text,text,text)','EXECUTE') OR NOT has_function_privilege('pp_worker','public.pp_planner_owned_sticker_asset(text,text,text,text,text)','EXECUTE') THEN RAISE EXCEPTION 'ACL'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ004', MESSAGE='Verified rollback';
 END;
 EXCEPTION WHEN SQLSTATE 'PZ004' THEN NULL; END;
END $qa$;
