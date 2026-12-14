-- Apply only after frontend and Worker supporting both sizes/counts are deployed.
BEGIN;
ALTER TABLE public.pp_planner_personal_stickers DROP CONSTRAINT pp_planner_personal_stickers_bytes_check;
ALTER TABLE public.pp_planner_personal_stickers ADD CONSTRAINT pp_planner_personal_stickers_bytes_check CHECK (bytes BETWEEN 33 AND 4194304);
CREATE OR REPLACE FUNCTION public.pp_planner_personal_reserve(p_token text,p_edition text,p_version text,p_sha text,p_title text,p_bytes integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $$
DECLARE g uuid; a public.pp_planner_personal_stickers%ROWTYPE; n integer; total bigint;
BEGIN
 g:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF g IS NULL THEN RETURN NULL; END IF;
 IF p_sha IS NULL OR p_sha !~ '^[0-9a-f]{64}$' OR p_title IS NULL OR char_length(p_title) NOT BETWEEN 1 AND 120 OR p_bytes IS NULL OR p_bytes NOT BETWEEN 33 AND 4194304 THEN RETURN jsonb_build_object('status','invalid_payload'); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-personal-stickers:'||g::text,0));
 SELECT * INTO a FROM public.pp_planner_personal_stickers WHERE grant_id=g AND sha256=p_sha;
 IF a.id IS NULL THEN
 SELECT count(*),coalesce(sum(bytes),0) INTO n,total FROM public.pp_planner_personal_stickers WHERE grant_id=g;
 IF n>=1000 OR total+p_bytes>268435456 THEN RETURN jsonb_build_object('status','limit'); END IF;
 INSERT INTO public.pp_planner_personal_stickers(grant_id,sha256,title,bytes) VALUES(g,p_sha,p_title,p_bytes) RETURNING * INTO a;
 END IF;
 IF a.bytes<>p_bytes THEN RETURN jsonb_build_object('status','invalid_payload'); END IF;
 RETURN jsonb_build_object('grant_id',g,'asset_id',a.id,'sha256',a.sha256,'bytes',a.bytes,'ready',a.ready_at IS NOT NULL);
END $$;

COMMIT;
