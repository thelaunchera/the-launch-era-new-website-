DO $qa$
DECLARE oid uuid:=gen_random_uuid(); ck uuid:=gen_random_uuid(); er uuid:=gen_random_uuid(); sh uuid:=gen_random_uuid(); tok text:=repeat('D',43); selected text; got jsonb; sticker jsonb;
BEGIN
 SELECT b.public_id INTO selected FROM public.shop_card_bonus_catalog b JOIN public.shop_catalog c ON c.public_id=b.public_id JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-originals' AND o.object_path=c.storage_path WHERE c.published AND c.sale_enabled AND c.original_verified AND c.preview_qa='passed' AND o.status='verified' AND o.mime_type='image/png' AND o.sha256 ~ '^[a-f0-9]{64}$' AND o.source_bytes BETWEEN 33 AND 5242880 ORDER BY b.public_id LIMIT 1;
 IF selected IS NULL THEN RAISE EXCEPTION 'No eligible decoration fixture'; END IF;
 sticker:=jsonb_build_object('id',selected,'x',20,'y',70,'size',30,'rotation',-12);
 BEGIN
 INSERT INTO public.orders(id,status,currency,total_cents,is_test) VALUES(oid,'paid','usd',100,false);
 INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash) VALUES(oid,gen_random_uuid(),100,'usd',now(),encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex'));
 INSERT INTO public.shop_card_extras_drafts(ref,card_key,settings,audio_bytes,photo_bytes,ready) VALUES(er,ck,jsonb_build_object('stickers',jsonb_build_array(sticker)),0,0,true);
 INSERT INTO public.shop_order_cards(order_id,card_key,design_id,format,language,background_id,recipient,price_cents,extras_ref,share_id) VALUES(oid,ck::text,'birthday','animated','en','qa-bg','QA',100,er,sh);
 got:=public.pp_private_card_decor_manifest(NULL,tok,ck::text);
 IF jsonb_array_length(got) IS DISTINCT FROM 1 OR got#>>'{0,id}' IS DISTINCT FROM selected OR got#>>'{0,mime}' IS DISTINCT FROM 'image/png' THEN RAISE EXCEPTION 'Decoration authorization failed'; END IF;
 IF public.pp_private_card_decor_manifest(sh,NULL,NULL) IS DISTINCT FROM got OR public.pp_private_card_decor_manifest(NULL,tok,gen_random_uuid()::text) IS NOT NULL THEN RAISE EXCEPTION 'Card isolation failed'; END IF;
 UPDATE public.shop_card_extras_drafts SET settings=jsonb_build_object('stickers',jsonb_build_array(sticker,sticker)) WHERE ref=er;
 IF public.pp_private_card_decor_manifest(sh,NULL,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Duplicate decorations accepted'; END IF;
 UPDATE public.shop_card_extras_drafts SET settings=jsonb_build_object('stickers',jsonb_build_array(sticker||'{"size":1000}'::jsonb)) WHERE ref=er;
 IF public.pp_private_card_decor_manifest(sh,NULL,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Invalid placement accepted'; END IF;
 UPDATE public.shop_card_extras_drafts SET settings=jsonb_build_object('stickers',jsonb_build_array(sticker||'{"id":"qa-nonexistent-decoration"}'::jsonb)) WHERE ref=er;
 IF public.pp_private_card_decor_manifest(sh,NULL,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Unapproved decoration accepted'; END IF;
 UPDATE public.shop_card_extras_drafts SET settings=jsonb_build_object('stickers',jsonb_build_array(sticker)) WHERE ref=er;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
 IF public.pp_private_card_decor_manifest(sh,NULL,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Revoked card accepted'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='QA passed; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.orders WHERE id=oid) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;
