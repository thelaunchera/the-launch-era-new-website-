DO $qa$
DECLARE ck uuid:=gen_random_uuid(); wrong uuid:=gen_random_uuid(); cr uuid; er uuid; textref uuid; d public.shop_card_extras_drafts%ROWTYPE; denied boolean; n integer;
BEGIN
 BEGIN
 cr:=public.pp_stage_card_personalization(ck,'{}',NULL,0,'image/jpeg',128,true);
 SELECT * INTO d FROM public.shop_card_extras_drafts WHERE ref=cr;
 IF d.ready OR d.settings->'coverReady'<>'false'::jsonb THEN RAISE EXCEPTION 'Unverified cover exposed'; END IF;
 IF public.pp_finalize_card_personalization(wrong,cr,NULL,repeat('a',64)) THEN RAISE EXCEPTION 'Wrong key finalized'; END IF;
 denied:=false;
 BEGIN PERFORM public.pp_stage_card_personalization(ck,jsonb_build_object('coverRef',cr::text),NULL,0,NULL,0,false); EXCEPTION WHEN OTHERS THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Unverified cover accepted'; END IF;
 IF NOT public.pp_finalize_card_personalization(ck,cr,NULL,repeat('a',64)) THEN RAISE EXCEPTION 'Cover finalization failed'; END IF;
 SELECT * INTO d FROM public.shop_card_extras_drafts WHERE ref=cr;
 IF d.ready OR d.settings->'coverReady'<>'true'::jsonb THEN RAISE EXCEPTION 'Cover status mismatch'; END IF;
 er:=public.pp_stage_card_personalization(ck,jsonb_build_object('coverRef',cr::text,'frontText',jsonb_build_object('text','QA')),'audio/wav',32,'image/jpeg',128,false);
 IF EXISTS(SELECT 1 FROM public.shop_card_extras_drafts WHERE ref=er AND ready) THEN RAISE EXCEPTION 'Unverified media exposed'; END IF;
 IF public.pp_finalize_card_personalization(ck,er,NULL,repeat('b',64)) THEN RAISE EXCEPTION 'Missing digest accepted'; END IF;
 IF NOT public.pp_finalize_card_personalization(ck,er,repeat('c',64),repeat('b',64)) THEN RAISE EXCEPTION 'Media finalization failed'; END IF;
 IF NOT public.pp_finalize_card_personalization(ck,er,repeat('c',64),repeat('b',64)) THEN RAISE EXCEPTION 'Idempotent finalization failed'; END IF;
 denied:=false;
 BEGIN PERFORM public.pp_finalize_card_personalization(ck,er,repeat('d',64),repeat('b',64)); EXCEPTION WHEN OTHERS THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Media overwrite accepted'; END IF;
 SELECT count(*) INTO n FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-card-delivery' AND object_path IN ('photo/'||cr,'photo/'||er,'audio/'||er) AND status='verified';
 IF n<>3 OR NOT EXISTS(SELECT 1 FROM public.shop_card_extras_drafts WHERE ref=er AND ready) THEN RAISE EXCEPTION 'Atomic ledger mismatch'; END IF;
 textref:=public.pp_stage_card_personalization(ck,'{"frontOnly":true,"frontText":{"text":"QA"}}',NULL,0,NULL,0,false);
 IF NOT EXISTS(SELECT 1 FROM public.shop_card_extras_drafts WHERE ref=textref AND ready) THEN RAISE EXCEPTION 'Text draft unavailable'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='QA passed; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.shop_card_extras_drafts WHERE card_key=ck) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;
