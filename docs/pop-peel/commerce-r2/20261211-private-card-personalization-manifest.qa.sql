DO $qa$
DECLARE oid uuid:=gen_random_uuid(); ck uuid:=gen_random_uuid(); er uuid:=gen_random_uuid(); cr uuid:=gen_random_uuid(); sh uuid:=gen_random_uuid(); tok text:=repeat('P',43); got jsonb;
BEGIN
 IF public.pp_private_card_personalization_manifest(NULL,'invalid',ck::text) IS NOT NULL THEN RAISE EXCEPTION 'invalid credential accepted'; END IF;
 BEGIN
 INSERT INTO public.orders(id,status,currency,total_cents,is_test) VALUES(oid,'paid','usd',100,false);
 INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash) VALUES(oid,gen_random_uuid(),100,'usd',now(),encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex'));
 INSERT INTO public.shop_card_extras_drafts(ref,card_key,settings,audio_mime,audio_bytes,photo_mime,photo_bytes,ready) VALUES(er,ck,jsonb_build_object('frontText',jsonb_build_object('text','QA'),'coverRef',cr::text),'audio/wav',32,'image/jpeg',128,true),(cr,ck,'{"coverDraftOnly":true,"coverReady":true}',NULL,0,'image/jpeg',128,false);
 INSERT INTO public.shop_order_cards(order_id,card_key,design_id,format,language,background_id,recipient,price_cents,extras_ref,share_id) VALUES(oid,ck::text,'vintage-new-personal-cover','animated','es','qa-bg','QA',100,er,sh);
 INSERT INTO public.pop_peel_r2_objects(bucket_id,object_path,r2_key,source_bytes,mime_type,sha256,status,verified_at) VALUES
 ('pop-peel-card-delivery','photo/'||er,'card-delivery/photo/'||er,128,'image/jpeg',repeat('a',64),'verified',now()),
 ('pop-peel-card-delivery','audio/'||er,'card-delivery/audio/'||er,32,'audio/wav',repeat('b',64),'verified',now()),
 ('pop-peel-card-delivery','photo/'||cr,'card-delivery/photo/'||cr,128,'image/jpeg',repeat('c',64),'verified',now());
 got:=public.pp_private_card_personalization_manifest(NULL,tok,ck::text);
 IF got->>'kind' IS DISTINCT FROM 'personalized' OR got#>>'{media,photo,bytes}' IS DISTINCT FROM '128' OR got#>>'{media,audio,bytes}' IS DISTINCT FROM '32' OR got#>>'{media,cover,sha256}' IS DISTINCT FROM repeat('c',64) OR got#>>'{settings,frontText,text}' IS DISTINCT FROM 'QA' OR got->'settings' ? 'coverRef' THEN RAISE EXCEPTION 'personalized manifest mismatch'; END IF;
 IF public.pp_private_card_personalization_manifest(sh,NULL,NULL) IS DISTINCT FROM got OR public.pp_private_card_personalization_manifest(NULL,tok,gen_random_uuid()::text) IS NOT NULL OR public.pp_private_card_personalization_manifest(sh,tok,ck::text) IS NOT NULL THEN RAISE EXCEPTION 'credential isolation failure'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
 IF public.pp_private_card_personalization_manifest(NULL,tok,ck::text) IS NOT NULL OR public.pp_private_card_personalization_manifest(sh,NULL,NULL) IS NOT NULL THEN RAISE EXCEPTION 'revocation failure'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=NULL WHERE order_id=oid;
 UPDATE public.orders SET is_test=true WHERE id=oid;
 IF public.pp_private_card_personalization_manifest(sh,NULL,NULL) IS NOT NULL THEN RAISE EXCEPTION 'test order accepted'; END IF;
 UPDATE public.orders SET is_test=false WHERE id=oid;
 UPDATE public.pop_peel_r2_objects SET source_bytes=129 WHERE bucket_id='pop-peel-card-delivery' AND object_path='photo/'||er;
 IF public.pp_private_card_personalization_manifest(sh,NULL,NULL) IS NOT NULL THEN RAISE EXCEPTION 'unverified photo accepted'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='QA verified; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.orders WHERE id=oid) THEN RAISE EXCEPTION 'fixture persisted'; END IF;
END;
$qa$;
