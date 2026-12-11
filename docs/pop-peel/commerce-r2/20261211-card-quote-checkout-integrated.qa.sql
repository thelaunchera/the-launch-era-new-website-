-- Rehearsal only. Exercise actual checkout preparation; no Stripe request, no email.
DO $qa$
DECLARE ck uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); er uuid; oid uuid; sid text; st jsonb; reservation jsonb; c jsonb; q jsonb; total integer; tok text:=repeat('Q',43); sh uuid:=gen_random_uuid(); got jsonb; denied boolean;
BEGIN
 SELECT b.public_id INTO sid FROM public.shop_card_bonus_catalog b JOIN public.shop_catalog c ON c.public_id=b.public_id JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-originals' AND o.object_path=c.storage_path WHERE c.published AND c.sale_enabled AND c.original_verified AND c.preview_qa='passed' AND o.status='verified' AND o.mime_type='image/png' AND o.source_bytes BETWEEN 33 AND 5242880 ORDER BY b.public_id LIMIT 1;
 IF sid IS NULL THEN RAISE EXCEPTION 'No decoration fixture'; END IF;
 st:=jsonb_build_array(jsonb_build_object('id',sid,'x',20,'y',70,'size',30,'rotation',-12));
 BEGIN
 c:=jsonb_build_object('key',ck::text,'id','birthday','format','animated','lang','en','bg','original','to','QA','from','QA','message','QA');
 total:=(public.shop_quote_cards(jsonb_build_array(c))->>'total')::integer;
 er:=public.pp_stage_card_personalization(ck,jsonb_build_object('stickers',st,'frontText',jsonb_build_object('text','QA')),'audio/wav',32,'image/jpeg',128,false);
 reservation:=public.pp_reserve_card_decor_snapshots(ck,er);
 c:=c||jsonb_build_object('extras_ref',er::text);
 denied:=false;
 BEGIN PERFORM public.shop_prepare_mixed_checkout(req,ARRAY[]::text[],ARRAY[]::text[],jsonb_build_array(c),ARRAY[]::text[],total,ARRAY[]::text[],NULL); EXCEPTION WHEN OTHERS THEN denied:=true; END;
 IF NOT denied OR EXISTS(SELECT 1 FROM public.shop_checkout_attempts WHERE checkout_request_id=req) THEN RAISE EXCEPTION 'Unverified checkout allowed'; END IF;
 IF NOT public.pp_verify_card_decor_snapshot(ck,er,sid,reservation#>>'{0,sha256}') OR NOT public.pp_finalize_card_personalization(ck,er,repeat('a',64),repeat('b',64)) THEN RAISE EXCEPTION 'Fixture finalization failed'; END IF;
 denied:=false;
 BEGIN PERFORM public.shop_prepare_mixed_checkout(req,ARRAY[]::text[],ARRAY[]::text[],jsonb_build_array(c),ARRAY[]::text[],total+1,ARRAY[]::text[],NULL); EXCEPTION WHEN OTHERS THEN denied:=true; END;
 IF NOT denied OR EXISTS(SELECT 1 FROM public.shop_checkout_attempts WHERE checkout_request_id=req) THEN RAISE EXCEPTION 'Incorrect total allowed'; END IF;
 q:=public.shop_prepare_mixed_checkout(req,ARRAY[]::text[],ARRAY[]::text[],jsonb_build_array(c),ARRAY[]::text[],total,ARRAY[]::text[],NULL);
 oid:=(q->>'order_id')::uuid;
 IF (q->>'total')::integer<>total OR NOT EXISTS(SELECT 1 FROM public.shop_order_cards WHERE order_id=oid AND card_key=ck::text AND extras_ref=er AND price_cents=total) OR NOT EXISTS(SELECT 1 FROM public.shop_checkout_attempts WHERE order_id=oid AND checkout_request_id=req AND expected_total_cents=total) THEN RAISE EXCEPTION 'Checkout reference or price mismatch'; END IF;
 IF public.pp_card_draft_manifest(ck,er,false)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Assigned draft still accessible'; END IF;
 UPDATE public.shop_order_cards SET share_id=sh WHERE order_id=oid AND card_key=ck::text;
 UPDATE public.shop_checkout_attempts SET access_token_hash=encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex') WHERE order_id=oid;
 IF public.pp_private_card_personalization_manifest(sh,NULL,NULL) IS NOT NULL THEN RAISE EXCEPTION 'Pending order delivered'; END IF;
 -- Simulated entitlement strictly inside rolled-back rehearsal transaction.
 UPDATE public.orders SET status='paid',is_test=false WHERE id=oid;
 UPDATE public.shop_checkout_attempts SET payment_confirmed_at=now() WHERE order_id=oid;
 got:=public.pp_private_card_personalization_manifest(sh,NULL,NULL);
 IF got->>'kind' IS DISTINCT FROM 'personalized' OR got#>>'{media,audio,sha256}' IS DISTINCT FROM repeat('a',64) OR got#>>'{media,photo,sha256}' IS DISTINCT FROM repeat('b',64) THEN RAISE EXCEPTION 'Purchased media missing'; END IF;
 IF public.pp_private_card_personalization_manifest(NULL,tok,ck::text) IS DISTINCT FROM got OR public.pp_private_card_decor_manifest(sh,NULL,NULL)#>>'{0,key}' IS DISTINCT FROM reservation#>>'{0,destination}' THEN RAISE EXCEPTION 'Purchased snapshot mismatch'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
 IF public.pp_private_card_personalization_manifest(sh,NULL,NULL) IS NOT NULL OR public.pp_private_card_decor_manifest(NULL,tok,ck::text) IS NOT NULL THEN RAISE EXCEPTION 'Revoked entitlement delivered'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='QA passed; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.shop_checkout_attempts WHERE checkout_request_id=req) OR EXISTS(SELECT 1 FROM public.shop_card_extras_drafts WHERE card_key=ck) OR EXISTS(SELECT 1 FROM public.orders WHERE id=oid) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;
