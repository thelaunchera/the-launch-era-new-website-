BEGIN;
CREATE TABLE public.pp_card_artwork_versions (
 design_id text NOT NULL, language text NOT NULL CHECK(language IN ('en','es')),
 version_no integer NOT NULL CHECK(version_no>0),
 bucket_id text NOT NULL DEFAULT 'pop-peel-card-delivery' CHECK(bucket_id='pop-peel-card-delivery'),
 object_path text NOT NULL, r2_key text NOT NULL CHECK(r2_key='card-delivery/'||object_path),
 sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 size_bytes bigint NOT NULL CHECK(size_bytes BETWEEN 10000 AND 20971520),
 mime_type text NOT NULL CHECK(mime_type IN ('image/png','image/jpeg')),
 verified_at timestamptz NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(design_id,language,version_no),
 UNIQUE(design_id,language,sha256),
 FOREIGN KEY(design_id,language) REFERENCES public.shop_vintage_card_artwork(design_id,language) ON DELETE RESTRICT,
 FOREIGN KEY(bucket_id,object_path) REFERENCES public.pop_peel_r2_objects(bucket_id,object_path) ON DELETE RESTRICT
);
CREATE TABLE public.pp_card_order_artwork_versions (
 order_id uuid NOT NULL,card_key text NOT NULL,design_id text NOT NULL,language text NOT NULL,version_no integer NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(order_id,card_key),
 FOREIGN KEY(order_id,card_key) REFERENCES public.shop_order_cards(order_id,card_key) ON DELETE CASCADE,
 FOREIGN KEY(design_id,language,version_no) REFERENCES public.pp_card_artwork_versions(design_id,language,version_no) ON DELETE RESTRICT
);
ALTER TABLE public.pp_card_artwork_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pp_card_order_artwork_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pp_card_artwork_versions,public.pp_card_order_artwork_versions FROM PUBLIC,pp_worker;
INSERT INTO public.pp_card_artwork_versions(design_id,language,version_no,bucket_id,object_path,r2_key,sha256,size_bytes,mime_type,verified_at)
SELECT a.design_id,a.language,1,o.bucket_id,o.object_path,o.r2_key,o.sha256,o.source_bytes,o.mime_type,o.verified_at
FROM public.shop_vintage_card_artwork a JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-card-delivery' AND o.object_path=a.object_path
WHERE a.verified_at IS NOT NULL AND o.verified_at IS NOT NULL AND o.status='verified' AND o.sha256=a.verified_sha256 AND o.source_bytes=a.expected_bytes AND o.mime_type IN ('image/png','image/jpeg') AND o.r2_key='card-delivery/'||a.object_path;
INSERT INTO public.pp_card_order_artwork_versions(order_id,card_key,design_id,language,version_no)
SELECT c.order_id,c.card_key,c.design_id,c.language,v.version_no FROM public.shop_order_cards c JOIN public.pp_card_artwork_versions v ON v.design_id=c.design_id AND v.language=c.language AND v.version_no=1;
CREATE OR REPLACE FUNCTION public.pp_studio_card_register_replacement(p_subject uuid, p_design_id text, p_language text, p_expected_version integer, p_file jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE a public.shop_vintage_card_artwork%ROWTYPE; v public.pp_card_artwork_versions%ROWTYPE; o public.pop_peel_r2_objects%ROWTYPE; latest integer; file_sha text; file_mime text; file_size bigint; file_path text; file_key text; stamp timestamptz:=clock_timestamp();
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_design_id IS NULL OR p_design_id !~ '^vintage-new-[a-z0-9]+(-[a-z0-9]+)*$' OR length(p_design_id)>96 OR p_language IS NULL OR p_language NOT IN ('en','es') OR p_expected_version IS NULL OR p_expected_version<1 OR jsonb_typeof(p_file) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid replacement payload' USING ERRCODE='22023'; END IF;
 IF p_file-ARRAY['language','kind','sha256','mime_type','size','r2_key']<>'{}'::jsonb OR (SELECT count(*) FROM jsonb_object_keys(p_file))<>6 OR jsonb_typeof(p_file->'size') IS DISTINCT FROM 'number' OR EXISTS(SELECT 1 FROM jsonb_each(p_file) x WHERE x.key<>'size' AND jsonb_typeof(x.value)<>'string') THEN RAISE EXCEPTION 'Invalid file receipt' USING ERRCODE='22023'; END IF;
 file_sha:=p_file->>'sha256';file_mime:=p_file->>'mime_type';
 IF p_file->>'language' IS DISTINCT FROM p_language OR p_file->>'kind' IS DISTINCT FROM 'original' OR file_sha IS NULL OR file_sha !~ '^[a-f0-9]{64}$' OR file_mime IS NULL OR file_mime NOT IN ('image/png','image/jpeg') OR (p_file->>'size') !~ '^[0-9]{1,8}$' THEN RAISE EXCEPTION 'Invalid file metadata' USING ERRCODE='22023'; END IF;
 file_size:=(p_file->>'size')::bigint;
 IF file_size NOT BETWEEN 10000 AND 20971520 THEN RAISE EXCEPTION 'Invalid size' USING ERRCODE='22023'; END IF;
 file_path:='vintage/'||p_language||'/'||substring(p_design_id FROM 9)||'/'||file_sha||CASE WHEN file_mime='image/png' THEN '.png' ELSE '.jpg' END;
 file_key:='card-delivery/'||file_path;
 IF p_file->>'r2_key' IS DISTINCT FROM file_key THEN RAISE EXCEPTION 'Invalid R2 key' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-card:'||p_design_id,0));
 SELECT * INTO a FROM public.shop_vintage_card_artwork WHERE design_id=p_design_id AND language=p_language FOR UPDATE;
 IF NOT FOUND OR a.verified_at IS NULL OR a.verified_sha256 IS NULL THEN RAISE EXCEPTION 'Verified original required' USING ERRCODE='22023'; END IF;
 IF (a.object_path LIKE '%.png' AND file_mime<>'image/png') OR (a.object_path LIKE '%.jpg' AND file_mime<>'image/jpeg') OR (a.object_path NOT LIKE '%.png' AND a.object_path NOT LIKE '%.jpg') THEN RAISE EXCEPTION 'Replacement must preserve original format' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pp_card_artwork_versions x JOIN public.pop_peel_r2_objects l ON l.bucket_id=x.bucket_id AND l.object_path=x.object_path WHERE x.design_id=p_design_id AND x.language=p_language AND x.object_path=a.object_path AND x.sha256=a.verified_sha256 AND x.size_bytes=a.expected_bytes AND l.status='verified' AND l.sha256=x.sha256 AND l.source_bytes=x.size_bytes AND l.r2_key=x.r2_key AND l.verified_at IS NOT NULL) THEN RAISE EXCEPTION 'Active original baseline missing' USING ERRCODE='22023'; END IF;
 SELECT max(version_no) INTO latest FROM public.pp_card_artwork_versions WHERE design_id=p_design_id AND language=p_language;
 SELECT * INTO v FROM public.pp_card_artwork_versions WHERE design_id=p_design_id AND language=p_language AND sha256=file_sha;
 IF FOUND THEN
  IF v.object_path IS DISTINCT FROM file_path OR v.r2_key IS DISTINCT FROM file_key OR v.size_bytes IS DISTINCT FROM file_size OR v.mime_type IS DISTINCT FROM file_mime THEN RAISE EXCEPTION 'Existing version differs' USING ERRCODE='23505'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.pop_peel_r2_objects l WHERE l.bucket_id=v.bucket_id AND l.object_path=v.object_path AND l.r2_key=v.r2_key AND l.sha256=v.sha256 AND l.source_bytes=v.size_bytes AND l.mime_type=v.mime_type AND l.status='verified' AND l.verified_at IS NOT NULL) THEN RAISE EXCEPTION 'Version ledger mismatch' USING ERRCODE='23505'; END IF;
  RETURN jsonb_build_object('registered',true,'design_id',p_design_id,'language',p_language,'version_no',v.version_no,'active',false,'reused',true);
 END IF;
 IF latest IS DISTINCT FROM p_expected_version THEN RAISE EXCEPTION 'Version changed; refresh before retrying' USING ERRCODE='23505'; END IF;
 -- Trusted Worker must perform physical PUT and full readback before supplying receipt.
 INSERT INTO public.pop_peel_r2_objects(bucket_id,object_path,r2_key,source_bytes,mime_type,sha256,status,attempts,copied_at,verified_at,updated_at)
 VALUES('pop-peel-card-delivery',file_path,file_key,file_size,file_mime,file_sha,'verified',1,stamp,stamp,stamp) ON CONFLICT(bucket_id,object_path) DO NOTHING;
 SELECT * INTO STRICT o FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-card-delivery' AND object_path=file_path FOR UPDATE;
 IF o.r2_key IS DISTINCT FROM file_key OR o.sha256 IS DISTINCT FROM file_sha OR o.source_bytes IS DISTINCT FROM file_size OR o.mime_type IS DISTINCT FROM file_mime OR o.status IS DISTINCT FROM 'verified' OR o.verified_at IS NULL THEN RAISE EXCEPTION 'Conflicting R2 receipt' USING ERRCODE='23505'; END IF;
 INSERT INTO public.pp_card_artwork_versions(design_id,language,version_no,bucket_id,object_path,r2_key,sha256,size_bytes,mime_type,verified_at)
 VALUES(p_design_id,p_language,latest+1,o.bucket_id,o.object_path,o.r2_key,o.sha256,o.source_bytes,o.mime_type,o.verified_at);
 -- Deliberately stage only. No mutation of artwork pointer or historical order mappings.
 RETURN jsonb_build_object('registered',true,'design_id',p_design_id,'language',p_language,'version_no',latest+1,'active',false,'reused',false);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.pp_studio_card_replacement_state(p_subject uuid, p_design_id text, p_language text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE a public.shop_vintage_card_artwork%ROWTYPE; latest integer; active_version integer; mime text;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_design_id IS NULL OR p_design_id !~ '^vintage-new-[a-z0-9]+(-[a-z0-9]+)*$' OR length(p_design_id)>96 OR p_language IS NULL OR p_language NOT IN ('en','es') THEN RAISE EXCEPTION 'Invalid card slot' USING ERRCODE='22023'; END IF;
 SELECT * INTO a FROM public.shop_vintage_card_artwork WHERE design_id=p_design_id AND language=p_language;
 IF NOT FOUND OR a.verified_at IS NULL THEN RAISE EXCEPTION 'Verified baseline required' USING ERRCODE='22023'; END IF;
 SELECT max(version_no) INTO latest FROM public.pp_card_artwork_versions WHERE design_id=p_design_id AND language=p_language;
 SELECT v.version_no,v.mime_type INTO active_version,mime FROM public.pp_card_artwork_versions v JOIN public.pop_peel_r2_objects o USING(bucket_id,object_path) WHERE v.design_id=p_design_id AND v.language=p_language AND v.object_path=a.object_path AND v.sha256=a.verified_sha256 AND v.size_bytes=a.expected_bytes AND o.status='verified' AND o.verified_at IS NOT NULL AND o.sha256=v.sha256 AND o.source_bytes=v.size_bytes AND o.mime_type=v.mime_type AND o.r2_key=v.r2_key;
 IF active_version IS NULL OR latest IS NULL THEN RAISE EXCEPTION 'Verified baseline required' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('design_id',p_design_id,'language',p_language,'latest_version',latest,'active_version',active_version,'mime_type',mime);
END;
$function$
;
REVOKE ALL ON FUNCTION public.pp_studio_card_register_replacement(uuid,text,text,integer,jsonb),public.pp_studio_card_replacement_state(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_card_register_replacement(uuid,text,text,integer,jsonb),public.pp_studio_card_replacement_state(uuid,text,text) TO pp_worker;
COMMIT;
