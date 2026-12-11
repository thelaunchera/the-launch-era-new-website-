-- Rehearsal rollback only; no real purchases or R2 writes.
DO $qa$
DECLARE ck uuid:=gen_random_uuid(); er uuid; plain uuid; cover uuid; sid text; st jsonb; reservation jsonb;
BEGIN
 SELECT b.public_id INTO sid FROM public.shop_card_bonus_catalog b JOIN public.shop_catalog c ON c.public_id=b.public_id JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-originals' AND o.object_path=c.storage_path WHERE c.published AND c.sale_enabled AND c.original_verified AND c.preview_qa='passed' AND o.status='verified' AND o.mime_type='image/png' AND o.source_bytes BETWEEN 33 AND 5242880 ORDER BY b.public_id LIMIT 1;
 IF sid IS NULL THEN RAISE EXCEPTION 'Missing approved fixture'; END IF;
 st:=jsonb_build_array(jsonb_build_object('id',sid,'x',20,'y',70,'size',30,'rotation',-12));
 BEGIN
 er:=public.pp_stage_card_personalization(ck,jsonb_build_object('stickers',st),NULL,0,NULL,0,false);
 IF EXISTS(SELECT 1 FROM public.shop_card_extras_drafts WHERE ref=er AND ready) OR public.pp_card_draft_manifest(ck,er,false)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Premature readiness'; END IF;
 IF public.pp_finalize_card_personalization(ck,er,NULL,NULL) THEN RAISE EXCEPTION 'Unreserved decoration finalized'; END IF;
 reservation:=public.pp_reserve_card_decor_snapshots(ck,er);
 IF public.pp_finalize_card_personalization(ck,er,NULL,NULL) THEN RAISE EXCEPTION 'Unverified decoration finalized'; END IF;
 IF public.pp_verify_card_decor_snapshot(ck,er,sid,repeat('0',64)) THEN RAISE EXCEPTION 'Incorrect digest accepted'; END IF;
 IF NOT public.pp_verify_card_decor_snapshot(ck,er,sid,reservation#>>'{0,sha256}') THEN RAISE EXCEPTION 'Receipt denied'; END IF;
 IF public.pp_card_draft_manifest(ck,er,false)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Draft loaded before finalization'; END IF;
 IF NOT public.pp_finalize_card_personalization(ck,er,NULL,NULL) THEN RAISE EXCEPTION 'Verified decoration finalization failed'; END IF;
 IF public.pp_card_draft_manifest(ck,er,false)->>'route' IS DISTINCT FROM 'worker' THEN RAISE EXCEPTION 'Verified decoration recovery failed'; END IF;
 IF public.pp_card_draft_manifest(gen_random_uuid(),er,false)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Wrong card key allowed'; END IF;
 plain:=public.pp_stage_card_personalization(ck,jsonb_build_object('frontOnly',true,'frontText',jsonb_build_object('text','QA')),NULL,0,NULL,0,false);
 IF public.pp_card_draft_manifest(ck,plain,false)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Plain draft premature'; END IF;
 IF NOT public.pp_finalize_card_personalization(ck,plain,NULL,NULL) THEN RAISE EXCEPTION 'Plain draft finalization failed'; END IF;
 IF public.pp_card_draft_manifest(ck,plain,false)->>'route' IS DISTINCT FROM 'worker' THEN RAISE EXCEPTION 'Plain draft recovery failed'; END IF;
 cover:=public.pp_stage_card_personalization(ck,'{}',NULL,0,'image/jpeg',128,true);
 IF public.pp_card_draft_manifest(ck,cover,true)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Cover premature'; END IF;
 IF NOT public.pp_finalize_card_personalization(ck,cover,NULL,repeat('b',64)) THEN RAISE EXCEPTION 'Cover finalization failed'; END IF;
 IF public.pp_card_draft_manifest(ck,cover,true)->>'route' IS DISTINCT FROM 'worker' OR public.pp_card_draft_manifest(ck,cover,false)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Cover recovery failed'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='QA passed, roll back';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.shop_card_extras_drafts WHERE card_key=ck) OR EXISTS(SELECT 1 FROM public.pp_card_decor_snapshots WHERE draft_ref=er) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;
