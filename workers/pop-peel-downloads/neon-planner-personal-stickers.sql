-- Candidate migration: do not run until private Worker and rollback fixtures are reviewed.
BEGIN;
CREATE TABLE IF NOT EXISTS public.pp_planner_personal_stickers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 grant_id uuid NOT NULL REFERENCES public.pp_planner_engine_grants(id),
 sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
 bytes integer NOT NULL CHECK (bytes BETWEEN 33 AND 1048576),
 ready_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(grant_id,sha256)
);
ALTER TABLE public.pp_planner_personal_stickers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pp_planner_personal_stickers FROM PUBLIC,pp_worker;
CREATE OR REPLACE FUNCTION public.pp_planner_personal_reserve(p_token text,p_edition text,p_version text,p_sha text,p_title text,p_bytes integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $$
DECLARE g uuid; a public.pp_planner_personal_stickers%ROWTYPE; n integer; total bigint;
BEGIN
 g:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF g IS NULL THEN RETURN NULL; END IF;
 IF p_sha IS NULL OR p_sha !~ '^[0-9a-f]{64}$' OR p_title IS NULL OR char_length(p_title) NOT BETWEEN 1 AND 120 OR p_bytes IS NULL OR p_bytes NOT BETWEEN 33 AND 1048576 THEN RETURN jsonb_build_object('status','invalid_payload'); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-personal-stickers:'||g::text,0));
 SELECT * INTO a FROM public.pp_planner_personal_stickers WHERE grant_id=g AND sha256=p_sha;
 IF a.id IS NULL THEN
 SELECT count(*),coalesce(sum(bytes),0) INTO n,total FROM public.pp_planner_personal_stickers WHERE grant_id=g;
 IF n>=100 OR total+p_bytes>52428800 THEN RETURN jsonb_build_object('status','limit'); END IF;
 INSERT INTO public.pp_planner_personal_stickers(grant_id,sha256,title,bytes) VALUES(g,p_sha,p_title,p_bytes) RETURNING * INTO a;
 END IF;
 IF a.bytes<>p_bytes THEN RETURN jsonb_build_object('status','invalid_payload'); END IF;
 RETURN jsonb_build_object('grant_id',g,'asset_id',a.id,'sha256',a.sha256,'bytes',a.bytes,'ready',a.ready_at IS NOT NULL);
END $$;
CREATE OR REPLACE FUNCTION public.pp_planner_personal_finalize(p_token text,p_edition text,p_version text,p_asset uuid,p_sha text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $$
DECLARE g uuid;
BEGIN
 g:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF g IS NULL THEN RETURN false; END IF;
 UPDATE public.pp_planner_personal_stickers SET ready_at=coalesce(ready_at,now()) WHERE grant_id=g AND id=p_asset AND sha256=p_sha;
 RETURN FOUND;
END $$;
CREATE OR REPLACE FUNCTION public.pp_planner_personal_list(p_token text,p_edition text,p_version text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $$
DECLARE g uuid;
BEGIN
 g:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF g IS NULL THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('items',coalesce((SELECT jsonb_agg(jsonb_build_object('id','personal-'||id::text,'title',title) ORDER BY created_at,id) FROM public.pp_planner_personal_stickers WHERE grant_id=g AND ready_at IS NOT NULL),'[]'::jsonb));
END $$;
CREATE OR REPLACE FUNCTION public.pp_planner_personal_asset(p_token text,p_edition text,p_version text,p_asset uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $$
DECLARE g uuid; a public.pp_planner_personal_stickers%ROWTYPE;
BEGIN
 g:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF g IS NULL THEN RETURN NULL; END IF;
 SELECT * INTO a FROM public.pp_planner_personal_stickers WHERE grant_id=g AND id=p_asset AND ready_at IS NOT NULL;
 IF a.id IS NULL THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('grant_id',g,'asset_id',a.id,'sha256',a.sha256,'bytes',a.bytes);
END $$;
CREATE OR REPLACE FUNCTION public.pp_planner_engine_valid_personal_graphics(p_grant uuid, p_edition text, p_version text, p_payload jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE page record; el jsonb; ids text[]; k text; n numeric; clean jsonb; allowed text[];
BEGIN
 IF p_edition IS NULL OR p_edition NOT IN ('everyday','wellness','creative','money') OR p_version IS DISTINCT FROM '2027.1'
 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR octet_length(p_payload::text)>524288
 OR jsonb_typeof(p_payload->'pages') IS DISTINCT FROM 'object' THEN RETURN false; END IF;
 IF (SELECT count(*) FROM jsonb_object_keys(p_payload->'pages'))>600 THEN RETURN false; END IF;
 SELECT array_agg(v.asset_id) INTO allowed FROM public.pp_planner_included_verified(p_edition,p_version) v;
 allowed:=coalesce(allowed,ARRAY[]::text[])||ARRAY(SELECT 'personal-'||id::text FROM public.pp_planner_personal_stickers WHERE grant_id=p_grant AND ready_at IS NOT NULL);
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
END $function$
;
CREATE OR REPLACE FUNCTION public.pp_planner_engine_save(p_token text, p_edition text, p_version text, p_instance_id uuid, p_expected_revision bigint, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 DECLARE v_id uuid; v_revision bigint;
 BEGIN
 v_id:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
 IF v_id IS NULL OR p_instance_id IS DISTINCT FROM v_id THEN RETURN NULL; END IF;
 IF p_expected_revision IS NULL OR p_expected_revision<0 OR p_expected_revision>=9007199254740991
 OR NOT public.pp_planner_engine_valid_personal_graphics(v_id,p_edition,p_version,p_payload) THEN RETURN jsonb_build_object('status','invalid_payload'); END IF;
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
 END $function$
;
REVOKE ALL ON FUNCTION public.pp_planner_engine_valid_personal_graphics(uuid,text,text,jsonb) FROM PUBLIC,pp_worker;
REVOKE ALL ON FUNCTION public.pp_planner_personal_reserve(text,text,text,text,text,integer),public.pp_planner_personal_finalize(text,text,text,uuid,text),public.pp_planner_personal_list(text,text,text),public.pp_planner_personal_asset(text,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_planner_personal_reserve(text,text,text,text,text,integer),public.pp_planner_personal_finalize(text,text,text,uuid,text),public.pp_planner_personal_list(text,text,text),public.pp_planner_personal_asset(text,text,text,uuid) TO pp_worker;
COMMIT;
