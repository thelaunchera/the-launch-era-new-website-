-- Card Club: server-only verified R2 receipts and atomic bilingual draft creation.
-- Rehearsal installed; physical R2 QA and production installation remain gated.
CREATE OR REPLACE FUNCTION public.pp_studio_card_create_draft(p_subject uuid, p_card jsonb, p_files jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
 card_id text; f jsonb; file_lang text; file_kind text; file_sha text; file_mime text; file_size bigint; file_path text; file_bucket text; file_prefix text; file_ext text; max_bytes bigint; stamp timestamptz:=clock_timestamp(); preview_en text; preview_es text; slots text[]:=ARRAY[]::text[]; receipt public.pop_peel_r2_objects%ROWTYPE; slot text;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(p_card) IS DISTINCT FROM 'object' OR jsonb_typeof(p_files) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid draft payload' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(p_files)<>4 OR p_card-ARRAY['design_id','title_en','title_es','category','collection','bg','ink']<>'{}'::jsonb OR (SELECT count(*) FROM jsonb_object_keys(p_card))<>7 OR EXISTS(SELECT 1 FROM jsonb_each(p_card) v WHERE jsonb_typeof(v.value)<>'string') THEN RAISE EXCEPTION 'Invalid draft fields' USING ERRCODE='22023'; END IF;
 card_id:=p_card->>'design_id';
 IF card_id !~ '^vintage-new-studio-[a-z0-9]+(-[a-z0-9]+)*$' OR length(card_id)>96 OR length(trim(p_card->>'title_en')) NOT BETWEEN 2 AND 100 OR length(trim(p_card->>'title_es')) NOT BETWEEN 2 AND 100 OR length(trim(p_card->>'collection')) NOT BETWEEN 2 AND 80 OR (p_card->>'category') NOT IN ('birthday','friendship','thanks','love','encourage','holiday','baby','graduation','wedding','anniversary','housewarming','invitation','royal') OR (p_card->>'bg') !~ '^#[0-9a-fA-F]{6}$' OR (p_card->>'ink') !~ '^#[0-9a-fA-F]{6}$' THEN RAISE EXCEPTION 'Invalid card metadata' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-card:'||card_id,0));
 IF EXISTS(SELECT 1 FROM public.shop_card_design_catalog WHERE design_id=card_id) OR EXISTS(SELECT 1 FROM public.shop_vintage_card_artwork WHERE design_id=card_id) THEN RAISE EXCEPTION 'Card already exists' USING ERRCODE='23505'; END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(p_files) LOOP
  IF jsonb_typeof(f) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid file receipt' USING ERRCODE='22023'; END IF;
  IF f-ARRAY['language','kind','sha256','mime_type','size','r2_key']<>'{}'::jsonb OR (SELECT count(*) FROM jsonb_object_keys(f))<>6 OR jsonb_typeof(f->'size') IS DISTINCT FROM 'number' OR EXISTS(SELECT 1 FROM jsonb_each(f) v WHERE v.key<>'size' AND jsonb_typeof(v.value)<>'string') THEN RAISE EXCEPTION 'Invalid file receipt' USING ERRCODE='22023'; END IF;
  file_lang:=f->>'language';file_kind:=f->>'kind';file_sha:=f->>'sha256';file_mime:=f->>'mime_type';
  IF file_lang NOT IN ('en','es') OR file_kind NOT IN ('original','preview') OR file_sha !~ '^[a-f0-9]{64}$' OR (f->>'size') !~ '^[0-9]{1,8}$' THEN RAISE EXCEPTION 'Invalid file metadata' USING ERRCODE='22023'; END IF;
  file_size:=(f->>'size')::bigint;
  max_bytes:=CASE WHEN file_kind='preview' THEN 1048576 ELSE 20971520 END;
  IF file_size<10000 OR file_size>max_bytes OR file_mime NOT IN ('image/jpeg','image/png') OR (file_kind='preview' AND file_mime<>'image/jpeg') THEN RAISE EXCEPTION 'Invalid image size or type' USING ERRCODE='22023'; END IF;
  slot:=file_kind||':'||file_lang;
  IF slot=ANY(slots) THEN RAISE EXCEPTION 'Duplicate file slot' USING ERRCODE='22023'; END IF;
  slots:=array_append(slots,slot);
  file_ext:=CASE WHEN file_mime='image/png' THEN 'png' ELSE 'jpg' END;
  IF file_kind='original' THEN file_bucket:='pop-peel-card-delivery';file_prefix:='card-delivery/';file_path:='vintage/'||file_lang||'/'||substring(card_id FROM 9)||'/'||file_sha||'.'||file_ext;
  ELSE file_bucket:='pop-peel-previews';file_prefix:='previews/';file_path:='card-catalog/'||card_id||'/'||file_lang||'/'||file_sha||'.jpg'; END IF;
  IF (f->>'r2_key') IS DISTINCT FROM (file_prefix||file_path) THEN RAISE EXCEPTION 'Invalid R2 key' USING ERRCODE='22023'; END IF;
  SELECT * INTO receipt FROM public.pop_peel_r2_objects o WHERE o.bucket_id=file_bucket AND o.object_path=file_path FOR UPDATE;
  IF NOT FOUND OR receipt.r2_key IS DISTINCT FROM (file_prefix||file_path) OR receipt.sha256 IS DISTINCT FROM file_sha OR receipt.source_bytes IS DISTINCT FROM file_size OR receipt.mime_type IS DISTINCT FROM file_mime OR receipt.status IS DISTINCT FROM 'verified' OR receipt.verified_at IS NULL THEN RAISE EXCEPTION 'Verified R2 receipt required' USING ERRCODE='22023'; END IF;
  IF file_kind='original' THEN
   INSERT INTO public.shop_vintage_card_artwork(design_id,language,drive_file_id,expected_bytes,object_path,verified_sha256,verified_at) VALUES(card_id,file_lang,'studio-upload',file_size,file_path,file_sha,stamp);
  ELSIF file_lang='en' THEN preview_en:=file_path; ELSE preview_es:=file_path; END IF;
 END LOOP;
 IF cardinality(slots)<>4 OR NOT(slots @> ARRAY['original:en','original:es','preview:en','preview:es']) THEN RAISE EXCEPTION 'Four distinct files required' USING ERRCODE='22023'; END IF;
 INSERT INTO public.shop_card_design_catalog(design_id,title_en,title_es,category,collection,bg,ink,preview_path_en,preview_path_es,status,created_at,updated_at)
 VALUES(card_id,trim(p_card->>'title_en'),trim(p_card->>'title_es'),p_card->>'category',trim(p_card->>'collection'),p_card->>'bg',p_card->>'ink',preview_en,preview_es,'draft',stamp,stamp);
 RETURN jsonb_build_object('design_id',card_id,'status','draft','verified',true,'file_count',4);
END;
$function$;
REVOKE ALL ON FUNCTION public.pp_studio_card_create_draft(uuid,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_card_create_draft(uuid,jsonb,jsonb) TO pp_worker;

CREATE OR REPLACE FUNCTION public.pp_studio_card_register_verified_file(p_subject uuid, p_card_id text, p_file jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
 file_lang text; file_kind text; file_sha text; file_mime text; file_size bigint; max_bytes bigint; file_path text; file_bucket text; file_prefix text; file_ext text; file_key text; stamp timestamptz:=clock_timestamp(); receipt public.pop_peel_r2_objects%ROWTYPE;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_card_id IS NULL OR p_card_id !~ '^vintage-new-studio-[a-z0-9]+(-[a-z0-9]+)*$' OR length(p_card_id)>96 OR jsonb_typeof(p_file) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid card file payload' USING ERRCODE='22023'; END IF;
 IF p_file-ARRAY['language','kind','sha256','mime_type','size','r2_key']<>'{}'::jsonb OR (SELECT count(*) FROM jsonb_object_keys(p_file))<>6 OR jsonb_typeof(p_file->'size') IS DISTINCT FROM 'number' OR EXISTS(SELECT 1 FROM jsonb_each(p_file) v WHERE v.key<>'size' AND jsonb_typeof(v.value)<>'string') THEN RAISE EXCEPTION 'Invalid file receipt' USING ERRCODE='22023'; END IF;
 file_lang:=p_file->>'language';file_kind:=p_file->>'kind';file_sha:=p_file->>'sha256';file_mime:=p_file->>'mime_type';
 IF file_lang NOT IN ('en','es') OR file_kind NOT IN ('original','preview') OR file_sha !~ '^[a-f0-9]{64}$' OR (p_file->>'size') !~ '^[0-9]{1,8}$' THEN RAISE EXCEPTION 'Invalid file metadata' USING ERRCODE='22023'; END IF;
 file_size:=(p_file->>'size')::bigint;
 max_bytes:=CASE WHEN file_kind='preview' THEN 1048576 ELSE 20971520 END;
 IF file_size<10000 OR file_size>max_bytes OR file_mime NOT IN ('image/jpeg','image/png') OR (file_kind='preview' AND file_mime<>'image/jpeg') THEN RAISE EXCEPTION 'Invalid image size or type' USING ERRCODE='22023'; END IF;
 file_ext:=CASE WHEN file_mime='image/png' THEN 'png' ELSE 'jpg' END;
 IF file_kind='original' THEN file_bucket:='pop-peel-card-delivery';file_prefix:='card-delivery/';file_path:='vintage/'||file_lang||'/'||substring(p_card_id FROM 9)||'/'||file_sha||'.'||file_ext;
 ELSE file_bucket:='pop-peel-previews';file_prefix:='previews/';file_path:='card-catalog/'||p_card_id||'/'||file_lang||'/'||file_sha||'.jpg'; END IF;
 file_key:=file_prefix||file_path;
 IF (p_file->>'r2_key') IS DISTINCT FROM file_key THEN RAISE EXCEPTION 'Invalid R2 key' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-card:'||p_card_id,0));
 IF EXISTS(SELECT 1 FROM public.shop_card_design_catalog WHERE design_id=p_card_id) OR EXISTS(SELECT 1 FROM public.shop_vintage_card_artwork WHERE design_id=p_card_id) THEN RAISE EXCEPTION 'Card already exists' USING ERRCODE='23505'; END IF;
 -- Only the authenticated server may call this after R2 PUT and full SHA-256 readback.
 -- A duplicate receipt must match exactly; never overwrite an existing ledger row.
 INSERT INTO public.pop_peel_r2_objects(bucket_id,object_path,r2_key,source_bytes,mime_type,sha256,status,attempts,copied_at,verified_at,updated_at)
 VALUES(file_bucket,file_path,file_key,file_size,file_mime,file_sha,'verified',1,stamp,stamp,stamp)
 ON CONFLICT(bucket_id,object_path) DO NOTHING;
 SELECT * INTO STRICT receipt FROM public.pop_peel_r2_objects o WHERE o.bucket_id=file_bucket AND o.object_path=file_path FOR UPDATE;
 IF receipt.r2_key IS DISTINCT FROM file_key OR receipt.sha256 IS DISTINCT FROM file_sha OR receipt.source_bytes IS DISTINCT FROM file_size OR receipt.mime_type IS DISTINCT FROM file_mime OR receipt.status IS DISTINCT FROM 'verified' OR receipt.verified_at IS NULL THEN RAISE EXCEPTION 'Conflicting R2 receipt' USING ERRCODE='23505'; END IF;
 RETURN jsonb_build_object('registered',true,'language',file_lang,'kind',file_kind,'sha256',file_sha,'size',file_size);
END;
$function$;
REVOKE ALL ON FUNCTION public.pp_studio_card_register_verified_file(uuid,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_card_register_verified_file(uuid,text,jsonb) TO pp_worker;
