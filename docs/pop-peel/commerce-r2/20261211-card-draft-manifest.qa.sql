DO $qa$
DECLARE k uuid:=gen_random_uuid(); c uuid; e uuid; m jsonb;
BEGIN
 BEGIN
 c:=public.pp_stage_card_personalization(k,'{}',NULL,0,'image/jpeg',128,true);
 IF public.pp_card_draft_manifest(k,c,true)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Unverified cover exposed'; END IF;
 IF NOT public.pp_finalize_card_personalization(k,c,NULL,repeat('a',64)) THEN RAISE EXCEPTION 'Cover finalization failed'; END IF;
 m:=public.pp_card_draft_manifest(k,c,true);
 IF m->>'route' IS DISTINCT FROM 'worker' OR m#>>'{media,cover,sha256}' IS DISTINCT FROM repeat('a',64) THEN RAISE EXCEPTION 'Cover mismatch'; END IF;
 e:=public.pp_stage_card_personalization(k,jsonb_build_object('coverRef',c::text,'frontText',jsonb_build_object('text','QA')),'audio/wav',32,'image/jpeg',128,false);
 IF public.pp_card_draft_manifest(k,e,false)->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Unverified extras exposed'; END IF;
 IF NOT public.pp_finalize_card_personalization(k,e,repeat('b',64),repeat('c',64)) THEN RAISE EXCEPTION 'Extras finalization failed'; END IF;
 m:=public.pp_card_draft_manifest(k,e,false);
 IF m->>'route' IS DISTINCT FROM 'worker' OR m#>>'{settings,coverRef}' IS DISTINCT FROM c::text OR m#>>'{media,audio,sha256}' IS DISTINCT FROM repeat('b',64) OR m#>>'{media,photo,sha256}' IS DISTINCT FROM repeat('c',64) THEN RAISE EXCEPTION 'Draft readback mismatch'; END IF;
 IF public.pp_card_draft_manifest(gen_random_uuid(),e,false)->>'route' IS DISTINCT FROM 'denied' OR public.pp_card_draft_manifest(k,e,true)->>'route' IS DISTINCT FROM 'denied' OR public.pp_card_draft_manifest(k,gen_random_uuid(),false)->>'route' IS DISTINCT FROM 'legacy' THEN RAISE EXCEPTION 'Wrong-key or reference classification failure'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='QA passed; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.shop_card_extras_drafts WHERE card_key=k) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;