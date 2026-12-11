DO $qa$
DECLARE ck uuid:=gen_random_uuid(); er uuid; oid uuid:=gen_random_uuid(); sh uuid:=gen_random_uuid(); tok text:=repeat('V',43); sid text; st jsonb; reservation jsonb; snapshot jsonb; before_change jsonb;
BEGIN
 SELECT b.public_id INTO sid FROM public.shop_card_bonus_catalog b JOIN public.shop_catalog c ON c.public_id=b.public_id JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-originals' AND o.object_path=c.storage_path WHERE c.published AND c.sale_enabled AND c.original_verified AND c.preview_qa='passed' AND o.status='verified' AND o.mime_type='image/png' AND o.source_bytes BETWEEN 33 AND 5242880 ORDER BY b.public_id LIMIT 1;
 IF sid IS NULL THEN RAISE EXCEPTION 'No fixture source'; END IF;
 st:=jsonb_build_array(jsonb_build_object('id',sid,'x',20,'y',70,'size',30,'rotation',-12));
 BEGIN
 er:=public.pp_stage_card_personalization(ck,jsonb_build_object('stickers',st),NULL,0,NULL,0,false);
 reservation:=public.pp_reserve_card_decor_snapshots(ck,er);
 IF jsonb_array_length(reservation) IS DISTINCT FROM 1 OR reservation#>>'{0,id}' IS DISTINCT FROM sid THEN RAISE EXCEPTION 'Reserve failed'; END IF;
 IF public.pp_card_quote_r2_ready(ck::text,er::text,'animated','birthday') OR public.pp_card_decor_snapshot_manifest(er,st) IS NOT NULL THEN RAISE EXCEPTION 'Unverified snapshot accepted'; END IF;
 IF public.pp_verify_card_decor_snapshot(gen_random_uuid(),er,sid,reservation#>>'{0,sha256}') OR public.pp_verify_card_decor_snapshot(ck,er,sid,repeat('0',64)) THEN RAISE EXCEPTION 'Wrong receipt accepted'; END IF;
 IF NOT public.pp_verify_card_decor_snapshot(ck,er,sid,reservation#>>'{0,sha256}') THEN RAISE EXCEPTION 'Verify failed'; END IF;
 IF NOT public.pp_finalize_card_personalization(ck,er,NULL,NULL) THEN RAISE EXCEPTION 'Version finalization failed'; END IF;
 snapshot:=public.pp_card_decor_snapshot_manifest(er,st);
 IF snapshot#>>'{0,key}' IS DISTINCT FROM reservation#>>'{0,destination}' OR NOT public.pp_card_quote_r2_ready(ck::text,er::text,'animated','birthday') THEN RAISE EXCEPTION 'Version quote failed'; END IF;
 INSERT INTO public.orders(id,status,currency,total_cents,is_test) VALUES(oid,'paid','usd',100,false);
 INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash) VALUES(oid,gen_random_uuid(),100,'usd',now(),encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex'));
 INSERT INTO public.shop_order_cards(order_id,card_key,design_id,format,language,background_id,recipient,price_cents,extras_ref,share_id) VALUES(oid,ck::text,'birthday','animated','en','qa-bg','QA',100,er,sh);
 before_change:=public.pp_private_card_decor_manifest(sh,NULL,NULL);
 IF before_change IS DISTINCT FROM snapshot OR public.pp_private_card_decor_manifest(NULL,tok,ck::text) IS DISTINCT FROM snapshot THEN RAISE EXCEPTION 'Paid version mismatch'; END IF;
 -- Simulate a catalog retirement inside the rollback-only rehearsal fixture.
 UPDATE public.shop_catalog SET sale_enabled=false WHERE public_id=sid;
 IF public.pp_private_card_decor_manifest(sh,NULL,NULL) IS DISTINCT FROM before_change THEN RAISE EXCEPTION 'Catalog change affected purchase'; END IF;
 IF public.pp_verify_card_decor_snapshot(ck,er,sid,reservation#>>'{0,sha256}') THEN RAISE EXCEPTION 'Paid mutation accepted'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
 IF public.pp_private_card_decor_manifest(sh,NULL,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Revoked access accepted'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='QA passed; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.orders WHERE id=oid) OR EXISTS(SELECT 1 FROM public.shop_card_extras_drafts WHERE card_key=ck) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;