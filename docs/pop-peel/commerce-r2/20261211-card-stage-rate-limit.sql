-- Fixed-size rate ledger: no IP addresses, customer identifiers or payloads stored.
BEGIN;
CREATE TABLE public.pp_card_stage_rate_slots (
 slot integer PRIMARY KEY CHECK(slot BETWEEN 0 AND 1024),
 window_minute bigint NOT NULL,
 hits integer NOT NULL CHECK(hits BETWEEN 1 AND 240)
);
REVOKE ALL ON TABLE public.pp_card_stage_rate_slots FROM PUBLIC,pp_worker;
CREATE FUNCTION public.pp_card_stage_rate_allow(p_slot integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE minute_now bigint:=floor(extract(epoch FROM clock_timestamp())/60)::bigint; accepted integer;
BEGIN
 IF p_slot IS NULL OR p_slot NOT BETWEEN 0 AND 1023 THEN RETURN false; END IF;
 -- Per-slot burst: 24 requests/minute. Fixed slots cap cardinality at 1025 rows.
 INSERT INTO public.pp_card_stage_rate_slots AS t(slot,window_minute,hits) VALUES(p_slot,minute_now,1)
 ON CONFLICT(slot) DO UPDATE SET window_minute=excluded.window_minute,hits=CASE WHEN t.window_minute<excluded.window_minute THEN 1 ELSE t.hits+1 END
 WHERE t.window_minute<excluded.window_minute OR (t.window_minute=excluded.window_minute AND t.hits<24)
 RETURNING hits INTO accepted;
 IF NOT FOUND THEN RETURN false; END IF;
 -- Global burst: 240 requests/minute. A denied request cannot reserve a draft.
 INSERT INTO public.pp_card_stage_rate_slots AS t(slot,window_minute,hits) VALUES(1024,minute_now,1)
 ON CONFLICT(slot) DO UPDATE SET window_minute=excluded.window_minute,hits=CASE WHEN t.window_minute<excluded.window_minute THEN 1 ELSE t.hits+1 END
 WHERE t.window_minute<excluded.window_minute OR (t.window_minute=excluded.window_minute AND t.hits<240)
 RETURNING hits INTO accepted;
 RETURN FOUND;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_card_stage_rate_allow(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_card_stage_rate_allow(integer) TO pp_worker;
COMMIT;
