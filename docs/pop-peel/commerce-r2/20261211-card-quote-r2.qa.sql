DO $qa$
DECLARE ck uuid:=gen_random_uuid(); other_key uuid:=gen_random_uuid(); er uuid; cr uuid; front uuid; c jsonb; q jsonb; baseline integer; denied boolean;
BEGIN
 BEGIN
 c:=jsonb_build_object('key',ck::text,'id','birthday','format','animated','lang','en','bg','original','to','QA','from','QA','message','QA');
 q:=public.shop_quote_cards(jsonb_build_array(c));baseline:=(q->>'total')::integer;
 IF baseline<1 THEN RAISE EXCEPTION 'Invalid baseline'; END IF;
 er:=public.pp_stage_card_personalization(ck,'{}','audio/wav',32,'image/jpeg',128,false);
 IF public.pp_card_quote_r2_ready(ck::text,er::text,'animated','birthday') THEN RAISE EXCEPTION 'Unverified media accepted'; END IF;
 IF NOT public.pp_finalize_card_personalization(ck,er,repeat('a',64),repeat('b',64)) THEN RAISE EXCEPTION 'Fixture finalize failed'; END IF;
 q:=public.shop_quote_cards(jsonb_build_array(c||jsonb_build_object('extras_ref',er::text)));
 IF (q->>'total')::integer<>baseline OR q#>>'{cards,0,extras_ref}'<>er::text THEN RAISE EXCEPTION 'Price or reference changed'; END IF;
 IF public.pp_card_quote_r2_ready(other_key::text,er::text,'animated','birthday') OR public.pp_card_quote_r2_ready(ck::text,er::text,'digital','birthday') OR public.pp_card_quote_r2_ready(ck::text,er::text,'animated','vintage-new-personal-cover') THEN RAISE EXCEPTION 'Invalid capability or format accepted'; END IF;
 cr:=public.pp_stage_card_personalization(ck,'{}',NULL,0,'image/jpeg',128,true);
 IF NOT public.pp_finalize_card_personalization(ck,cr,NULL,repeat('c',64)) THEN RAISE EXCEPTION 'Cover finalize failed'; END IF;
 front:=public.pp_stage_card_personalization(ck,jsonb_build_object('frontOnly',true,'frontText',jsonb_build_object('text','QA'),'coverRef',cr::text),NULL,0,NULL,0,false);
 IF NOT public.pp_finalize_card_personalization(ck,front,NULL,NULL) THEN RAISE EXCEPTION 'Front-only finalization failed'; END IF;
 q:=public.shop_quote_cards(jsonb_build_array(c||jsonb_build_object('id','vintage-new-personal-cover','format','digital','extras_ref',front::text)));
 IF q#>>'{cards,0,extras_ref}'<>front::text OR (q->>'total')::integer<1 THEN RAISE EXCEPTION 'Custom cover quote unavailable'; END IF;
 IF public.pp_card_quote_r2_ready(ck::text,front::text,'digital','birthday') THEN RAISE EXCEPTION 'Cover substitution accepted'; END IF;
 denied:=false;
 BEGIN PERFORM public.shop_quote_cards(jsonb_build_array(c||jsonb_build_object('id','vintage-new-personal-cover'))); EXCEPTION WHEN OTHERS THEN denied:=true; END;
 IF NOT denied THEN RAISE EXCEPTION 'Cover without reference accepted'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='QA passed; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.shop_card_extras_drafts WHERE card_key=ck) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;
