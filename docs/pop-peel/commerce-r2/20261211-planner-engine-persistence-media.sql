-- Private planner media candidate. Independent per-sheet revisions; no live writes on install.
BEGIN;
CREATE TABLE public.pp_planner_media_assets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 grant_id uuid NOT NULL REFERENCES public.pp_planner_engine_grants(id) ON DELETE CASCADE,
 page_id text NOT NULL,
 sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
 mime text NOT NULL CHECK (mime IN ('image/jpeg','image/png')),
 bytes integer NOT NULL CHECK(bytes BETWEEN 33 AND 600000),
 ready_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(grant_id,page_id,sha256),
 UNIQUE(grant_id,page_id,id)
);
CREATE TABLE public.pp_planner_media_pages (
 grant_id uuid NOT NULL REFERENCES public.pp_planner_engine_grants(id) ON DELETE CASCADE,
 page_id text NOT NULL,
 revision bigint NOT NULL CHECK(revision BETWEEN 1 AND 9007199254740991),
 strokes jsonb NOT NULL CHECK(jsonb_typeof(strokes)='array' AND octet_length(strokes::text)<=200000),
 photo jsonb,
 photo_id uuid,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(grant_id,page_id),
 FOREIGN KEY(grant_id,page_id,photo_id) REFERENCES public.pp_planner_media_assets(grant_id,page_id,id),
 CHECK((photo IS NULL AND photo_id IS NULL) OR (jsonb_typeof(photo)='object' AND photo_id IS NOT NULL AND photo->>'asset_id'=photo_id::text))
);
ALTER TABLE public.pp_planner_media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pp_planner_media_pages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pp_planner_media_assets,public.pp_planner_media_pages FROM PUBLIC,pp_worker,anon,authenticated;

CREATE FUNCTION public.pp_planner_media_valid_page(p_page text)
 RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 SELECT CASE WHEN p_page IS NULL OR length(p_page)>86 OR p_page='notes:review-cover-settings' THEN false ELSE
 coalesce(public.pp_planner_engine_valid_payload(jsonb_build_object('preferences',jsonb_build_object('theme','light','cover','linen','language','en','weekStart',1),'pages',jsonb_build_object(p_page,jsonb_build_object('text','','tasks','[]'::jsonb,'elements','[]'::jsonb)))),false) END
 $fn$;
CREATE FUNCTION public.pp_planner_media_valid_strokes(p_strokes jsonb)
 RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE s jsonb; pt jsonb; n integer:=0;
 BEGIN
  IF jsonb_typeof(p_strokes) IS DISTINCT FROM 'array' OR octet_length(p_strokes::text)>200000 THEN RETURN false; END IF;
  IF jsonb_array_length(p_strokes)>60 THEN RETURN false; END IF;
  FOR s IN SELECT value FROM jsonb_array_elements(p_strokes) LOOP
   IF jsonb_typeof(s) IS DISTINCT FROM 'object' OR NOT(s ?& ARRAY['tool','color','width','points']) OR s-ARRAY['tool','color','width','points']<>'{}'::jsonb
    OR jsonb_typeof(s->'tool') IS DISTINCT FROM 'string' OR s->>'tool' NOT IN ('pen','marker')
    OR jsonb_typeof(s->'color') IS DISTINCT FROM 'string' OR s->>'color' NOT IN ('#382b2c','#91475a','#486a9b','#53734d','#a36b29','#e8acbb','#f0e1cf','#ffffff')
    OR jsonb_typeof(s->'width') IS DISTINCT FROM 'number' OR s->>'width' NOT IN ('2','4','8','16','28')
    OR jsonb_typeof(s->'points') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
   IF jsonb_array_length(s->'points') NOT BETWEEN 1 AND 400 THEN RETURN false; END IF;
   n:=n+jsonb_array_length(s->'points');IF n>6000 THEN RETURN false; END IF;
   FOR pt IN SELECT value FROM jsonb_array_elements(s->'points') LOOP
    IF jsonb_typeof(pt) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
    IF jsonb_array_length(pt)<>2 OR jsonb_typeof(pt->0) IS DISTINCT FROM 'number' OR jsonb_typeof(pt->1) IS DISTINCT FROM 'number' THEN RETURN false; END IF;
    IF (pt->>0)::numeric NOT BETWEEN 0 AND 1000 OR (pt->>1)::numeric NOT BETWEEN 0 AND 500 THEN RETURN false; END IF;
   END LOOP;
  END LOOP;RETURN true;
 END $fn$;
CREATE FUNCTION public.pp_planner_media_valid_photo(p_photo jsonb)
 RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE k text; v numeric;
 BEGIN
  IF p_photo IS NULL OR p_photo='null'::jsonb THEN RETURN true; END IF;
  IF jsonb_typeof(p_photo) IS DISTINCT FROM 'object' OR NOT(p_photo ?& ARRAY['asset_id','ratio','x','y','w']) OR p_photo-ARRAY['asset_id','ratio','x','y','w']<>'{}'::jsonb
   OR jsonb_typeof(p_photo->'asset_id') IS DISTINCT FROM 'string' OR p_photo->>'asset_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RETURN false; END IF;
  FOREACH k IN ARRAY ARRAY['ratio','x','y','w'] LOOP
   IF jsonb_typeof(p_photo->k) IS DISTINCT FROM 'number' THEN RETURN false; END IF;v:=(p_photo->>k)::numeric;
   IF (k='ratio' AND v NOT BETWEEN 0.0001 AND 12000) OR (k IN ('x','y') AND v NOT BETWEEN 0 AND 1) OR (k='w' AND v NOT BETWEEN 0.03 AND 1) THEN RETURN false; END IF;
  END LOOP;RETURN true;
 END $fn$;
-- No RPC can provision a grant. The paid access claim is still the sole provisioner.
CREATE FUNCTION public.pp_planner_media_read(p_token text,p_edition text,p_version text,p_page text)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE g uuid; m public.pp_planner_media_pages%ROWTYPE;
 BEGIN
  g:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
  IF g IS NULL OR NOT public.pp_planner_media_valid_page(p_page) THEN RETURN NULL; END IF;
  SELECT * INTO m FROM public.pp_planner_media_pages WHERE grant_id=g AND page_id=p_page;
  RETURN jsonb_build_object('page',p_page,'revision',coalesce(m.revision,0),'strokes',coalesce(m.strokes,'[]'::jsonb),'photo',m.photo);
 END $fn$;
CREATE FUNCTION public.pp_planner_media_save(p_token text,p_edition text,p_version text,p_page text,p_revision bigint,p_strokes jsonb,p_photo jsonb)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE g uuid; v_rev bigint; v_photo uuid; n integer; total bigint;
 BEGIN
  g:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
  IF g IS NULL OR NOT public.pp_planner_media_valid_page(p_page) THEN RETURN NULL; END IF;
  IF p_revision IS NULL OR p_revision<0 OR p_revision>=9007199254740991 OR NOT public.pp_planner_media_valid_strokes(p_strokes) OR NOT public.pp_planner_media_valid_photo(p_photo) THEN RETURN jsonb_build_object('status','invalid_payload'); END IF;
  IF p_photo='null'::jsonb THEN p_photo:=NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('pp-planner-media:'||g::text,0));
  IF p_photo IS NOT NULL THEN
   v_photo:=(p_photo->>'asset_id')::uuid;
   IF NOT EXISTS(SELECT 1 FROM public.pp_planner_media_assets WHERE grant_id=g AND page_id=p_page AND id=v_photo AND ready_at IS NOT NULL) THEN RETURN jsonb_build_object('status','invalid_payload'); END IF;
  END IF;
  SELECT count(*),coalesce(sum(octet_length(strokes::text)),0) INTO n,total FROM public.pp_planner_media_pages WHERE grant_id=g AND page_id<>p_page;
  IF n>=600 OR total+octet_length(p_strokes::text)>25000000 THEN RETURN jsonb_build_object('status','limit'); END IF;
  IF p_revision=0 THEN
   INSERT INTO public.pp_planner_media_pages(grant_id,page_id,revision,strokes,photo,photo_id) VALUES(g,p_page,1,p_strokes,p_photo,v_photo) ON CONFLICT DO NOTHING RETURNING revision INTO v_rev;
  ELSE
   UPDATE public.pp_planner_media_pages SET revision=revision+1,strokes=p_strokes,photo=p_photo,photo_id=v_photo,updated_at=now() WHERE grant_id=g AND page_id=p_page AND revision=p_revision RETURNING revision INTO v_rev;
  END IF;
  IF v_rev IS NOT NULL THEN RETURN jsonb_build_object('status','saved','revision',v_rev); END IF;
  SELECT revision INTO v_rev FROM public.pp_planner_media_pages WHERE grant_id=g AND page_id=p_page;
  RETURN jsonb_build_object('status','conflict','revision',coalesce(v_rev,0));
 END $fn$;
-- A reservation consumes quota before R2 writes. Retries use the same ID for the exact same bytes.
CREATE FUNCTION public.pp_planner_media_reserve(p_token text,p_edition text,p_version text,p_page text,p_sha text,p_mime text,p_bytes integer)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE g uuid; a public.pp_planner_media_assets%ROWTYPE; n integer; total bigint;
 BEGIN
  g:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
  IF g IS NULL OR NOT public.pp_planner_media_valid_page(p_page) THEN RETURN NULL; END IF;
  IF p_sha IS NULL OR p_sha !~ '^[0-9a-f]{64}$' OR p_mime IS NULL OR p_mime NOT IN ('image/jpeg','image/png') OR p_bytes IS NULL OR p_bytes NOT BETWEEN 33 AND 600000 THEN RETURN jsonb_build_object('status','invalid_payload'); END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('pp-planner-media:'||g::text,0));
  SELECT * INTO a FROM public.pp_planner_media_assets WHERE grant_id=g AND page_id=p_page AND sha256=p_sha;
  IF a.id IS NULL THEN
   SELECT count(*),coalesce(sum(bytes),0) INTO n,total FROM public.pp_planner_media_assets WHERE grant_id=g;
   IF n>=600 OR total+p_bytes>240000000 THEN RETURN jsonb_build_object('status','limit'); END IF;
   INSERT INTO public.pp_planner_media_assets(grant_id,page_id,sha256,mime,bytes) VALUES(g,p_page,p_sha,p_mime,p_bytes) RETURNING * INTO a;
  END IF;
  IF a.mime<>p_mime OR a.bytes<>p_bytes THEN RETURN jsonb_build_object('status','invalid_payload'); END IF;
  RETURN jsonb_build_object('grant_id',g,'asset_id',a.id,'sha256',a.sha256,'mime',a.mime,'bytes',a.bytes,'ready',a.ready_at IS NOT NULL);
 END $fn$;
CREATE FUNCTION public.pp_planner_media_finalize(p_token text,p_edition text,p_version text,p_page text,p_asset uuid,p_sha text)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE g uuid; v uuid;
 BEGIN
  g:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
  IF g IS NULL OR NOT public.pp_planner_media_valid_page(p_page) THEN RETURN NULL; END IF;
  UPDATE public.pp_planner_media_assets SET ready_at=coalesce(ready_at,now()) WHERE grant_id=g AND page_id=p_page AND id=p_asset AND sha256=p_sha RETURNING id INTO v;
  IF v IS NULL THEN RETURN NULL; END IF;RETURN jsonb_build_object('asset_id',v);
 END $fn$;
CREATE FUNCTION public.pp_planner_media_asset(p_token text,p_edition text,p_version text,p_page text,p_asset uuid)
 RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
 DECLARE g uuid; a public.pp_planner_media_assets%ROWTYPE;
 BEGIN
  g:=public.pp_planner_engine_authorized_grant(p_token,p_edition,p_version);
  IF g IS NULL OR NOT public.pp_planner_media_valid_page(p_page) THEN RETURN NULL; END IF;
  SELECT * INTO a FROM public.pp_planner_media_assets WHERE grant_id=g AND page_id=p_page AND id=p_asset AND ready_at IS NOT NULL;
  IF a.id IS NULL THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('grant_id',g,'asset_id',a.id,'sha256',a.sha256,'mime',a.mime,'bytes',a.bytes,'ready',true);
 END $fn$;
REVOKE ALL ON FUNCTION public.pp_planner_media_valid_page(text),public.pp_planner_media_valid_strokes(jsonb),public.pp_planner_media_valid_photo(jsonb),public.pp_planner_media_read(text,text,text,text),public.pp_planner_media_save(text,text,text,text,bigint,jsonb,jsonb),public.pp_planner_media_reserve(text,text,text,text,text,text,integer),public.pp_planner_media_finalize(text,text,text,text,uuid,text),public.pp_planner_media_asset(text,text,text,text,uuid) FROM PUBLIC,pp_worker,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pp_planner_media_read(text,text,text,text),public.pp_planner_media_save(text,text,text,text,bigint,jsonb,jsonb),public.pp_planner_media_reserve(text,text,text,text,text,text,integer),public.pp_planner_media_finalize(text,text,text,text,uuid,text),public.pp_planner_media_asset(text,text,text,text,uuid) TO pp_worker;
COMMIT;
