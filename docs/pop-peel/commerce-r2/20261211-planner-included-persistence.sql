-- Preserve existing revision CAS and text/task validator. Only included 2027.1 stickers are added.
BEGIN;
CREATE FUNCTION public.pp_planner_engine_valid_graphics(p_edition text,p_version text,p_payload jsonb)
RETURNS boolean LANGUAGE plpgsql STABLE SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE page record; el jsonb; ids text[]; k text; n numeric; clean jsonb; allowed text[];
BEGIN
 IF p_edition IS NULL OR p_edition NOT IN ('everyday','wellness','creative','money') OR p_version IS DISTINCT FROM '2027.1'
 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR octet_length(p_payload::text)>524288
 OR jsonb_typeof(p_payload->'pages') IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(p_payload->'pages'))>600 THEN RETURN false; END IF;
 SELECT array_agg(v.asset_id) INTO allowed FROM public.pp_planner_included_verified(p_edition,p_version) v;
 clean:=p_payload;
 FOR page IN SELECT * FROM jsonb_each(p_payload->'pages') LOOP
  IF jsonb_typeof(page.value) IS DISTINCT FROM 'object' OR jsonb_typeof(page.value->'elements') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(page.value->'elements')>100 THEN RETURN false; END IF;
  ids:=ARRAY[]::text[];
  FOR el IN SELECT value FROM jsonb_array_elements(page.value->'elements') LOOP
   IF jsonb_typeof(el) IS DISTINCT FROM 'object' OR NOT(el ?& ARRAY['id','kind','assetId','x','y','scale','rotation'])
   OR el-ARRAY['id','kind','assetId','x','y','scale','rotation']<>'{}'::jsonb
   OR el->>'kind' IS DISTINCT FROM 'sticker' OR jsonb_typeof(el->'id') IS DISTINCT FROM 'string'
   OR el->>'id' !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$' OR el->>'id' IN ('constructor','prototype','__proto__')
   OR el->>'id'=ANY(ids) OR jsonb_typeof(el->'assetId') IS DISTINCT FROM 'string'
   OR NOT coalesce((el->>'assetId')=ANY(allowed),false) THEN RETURN false; END IF;
   ids:=array_append(ids,el->>'id');
   FOREACH k IN ARRAY ARRAY['x','y','scale','rotation'] LOOP
    IF jsonb_typeof(el->k) IS DISTINCT FROM 'number' THEN RETURN false; END IF;
    n:=(el->>k)::numeric;
    IF (k IN ('x','y') AND (n<0 OR n>1)) OR (k='scale' AND (n<0.1 OR n>4))
    OR (k='rotation' AND (n< -180 OR n>180)) THEN RETURN false; END IF;
   END LOOP;
  END LOOP;
  clean:=jsonb_set(clean,ARRAY['pages',page.key,'elements'],'[]'::jsonb,false);
 END LOOP;
 RETURN coalesce(public.pp_planner_engine_valid_payload(clean),false);
END $fn$;
REVOKE ALL ON FUNCTION public.pp_planner_engine_valid_graphics(text,text,jsonb) FROM PUBLIC,pp_worker,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pp_planner_engine_save(p_token text,p_edition text,p_version text,p_instance_id uuid,p_expected_revision bigint,p_payload jsonb)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE v_id uuid; v_revision bigint;
 BEGIN
 v_id:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF v_id IS NULL OR p_instance_id IS DISTINCT FROM v_id THEN RETURN NULL; END IF;
 IF p_expected_revision IS NULL OR p_expected_revision<0 OR p_expected_revision>=9007199254740991
 OR NOT public.pp_planner_engine_valid_graphics(p_edition,p_version,p_payload) THEN RETURN jsonb_build_object('status','invalid_payload'); END IF;
 IF p_expected_revision=0 THEN
   INSERT INTO public.pp_planner_engine_instances(grant_id,revision,payload) VALUES(v_id,1,p_payload)
   ON CONFLICT(grant_id) DO NOTHING RETURNING revision INTO v_revision;
 ELSE
   UPDATE public.pp_planner_engine_instances SET revision=revision+1,payload=p_payload,updated_at=now()
   WHERE grant_id=v_id AND revision=p_expected_revision RETURNING revision INTO v_revision;
 END IF;
 IF v_revision IS NOT NULL THEN RETURN jsonb_build_object('status','saved','revision',v_revision); END IF;
 SELECT revision INTO v_revision FROM public.pp_planner_engine_instances WHERE grant_id=v_id;
 RETURN jsonb_build_object('status','conflict','revision',coalesce(v_revision,0));
 END $fn$;

REVOKE ALL ON FUNCTION public.pp_planner_engine_save(text,text,text,uuid,bigint,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pp_planner_engine_save(text,text,text,uuid,bigint,jsonb) TO pp_worker;
COMMIT;
