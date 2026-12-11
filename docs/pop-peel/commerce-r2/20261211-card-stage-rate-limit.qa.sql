-- Rehearsal only; counter changes rolled back.
DO $qa$
DECLARE n int; slot_id int:=721;
BEGIN
 IF EXISTS(SELECT 1 FROM public.pp_card_stage_rate_slots) THEN RAISE EXCEPTION 'Use empty rehearsal rate ledger'; END IF;
 BEGIN
 IF public.pp_card_stage_rate_allow(-1) OR public.pp_card_stage_rate_allow(1024) OR public.pp_card_stage_rate_allow(NULL) THEN RAISE EXCEPTION 'Invalid slot accepted'; END IF;
 FOR n IN 1..24 LOOP IF NOT public.pp_card_stage_rate_allow(slot_id) THEN RAISE EXCEPTION 'Valid request rejected'; END IF; END LOOP;
 IF public.pp_card_stage_rate_allow(slot_id) THEN RAISE EXCEPTION 'Rate exceeded'; END IF;
 FOR n IN 1..216 LOOP IF NOT public.pp_card_stage_rate_allow(n) THEN RAISE EXCEPTION 'Global limit premature'; END IF; END LOOP;
 IF public.pp_card_stage_rate_allow(722) THEN RAISE EXCEPTION 'Global limit bypassed'; END IF;
 UPDATE public.pp_card_stage_rate_slots SET window_minute=window_minute-1;
 IF NOT public.pp_card_stage_rate_allow(slot_id) THEN RAISE EXCEPTION 'Window did not reset'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='Rollback QA';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.pp_card_stage_rate_slots) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;
