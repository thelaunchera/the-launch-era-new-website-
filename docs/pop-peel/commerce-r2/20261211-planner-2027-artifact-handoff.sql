-- One approved archive only. No PNGs or provider credentials are stored.
-- URL is an expiring, artifact-specific GitHub download capability (<= 50 seconds).
-- Revoke all direct access; pp_worker has only the three narrow operations.
CREATE TABLE pop_peel_private.pp_planner_2027_artifact_handoff (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 request_id uuid, requested_at timestamptz,
 artifact_url text, expires_at timestamptz, received_at timestamptz,
 CHECK((artifact_url IS NULL)=(expires_at IS NULL)),
 CHECK(artifact_url IS NULL OR length(artifact_url)<=12000)
);
ALTER TABLE pop_peel_private.pp_planner_2027_artifact_handoff ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE pop_peel_private.pp_planner_2027_artifact_handoff FROM PUBLIC, pp_worker;
INSERT INTO pop_peel_private.pp_planner_2027_artifact_handoff(singleton) VALUES(true);
CREATE FUNCTION public.pp_planner_2027_request_artifact(p_request uuid)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
BEGIN
 IF p_request IS NULL THEN RETURN false; END IF;
 UPDATE pop_peel_private.pp_planner_2027_artifact_handoff
 SET request_id=p_request,requested_at=clock_timestamp(),artifact_url=NULL,expires_at=NULL,received_at=NULL
 WHERE singleton AND (request_id IS NULL OR requested_at < clock_timestamp()-interval '12 minutes');
 RETURN FOUND;
END $fn$;
CREATE FUNCTION public.pp_planner_2027_take_artifact(p_request uuid)
RETURNS text LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE v text;
BEGIN
 SELECT artifact_url INTO v FROM pop_peel_private.pp_planner_2027_artifact_handoff
 WHERE singleton AND request_id=p_request AND received_at IS NULL
 AND requested_at>clock_timestamp()-interval '10 minutes'
 AND expires_at>clock_timestamp()+interval '8 seconds'
 AND expires_at<=clock_timestamp()+interval '50 seconds'
 FOR UPDATE;
 IF v IS NULL THEN RETURN NULL; END IF;
 UPDATE pop_peel_private.pp_planner_2027_artifact_handoff
 SET artifact_url=NULL,expires_at=NULL WHERE singleton AND request_id=p_request;
 RETURN v;
END $fn$;
CREATE FUNCTION public.pp_planner_2027_ack_artifact(p_request uuid,p_sha text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
BEGIN
 IF p_sha IS DISTINCT FROM '4851462b4172d552a738fdf2de42bc8b6fa0495dccdefa1bc780d40c3fbd1ea1' THEN RETURN false; END IF;
 UPDATE pop_peel_private.pp_planner_2027_artifact_handoff
 SET received_at=clock_timestamp(),artifact_url=NULL,expires_at=NULL
 WHERE singleton AND request_id=p_request AND requested_at>clock_timestamp()-interval '10 minutes' AND received_at IS NULL;
 RETURN FOUND;
END $fn$;
REVOKE ALL ON FUNCTION public.pp_planner_2027_request_artifact(uuid),public.pp_planner_2027_take_artifact(uuid),public.pp_planner_2027_ack_artifact(uuid,text) FROM PUBLIC,pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_planner_2027_request_artifact(uuid),public.pp_planner_2027_take_artifact(uuid),public.pp_planner_2027_ack_artifact(uuid,text) TO pp_worker;
