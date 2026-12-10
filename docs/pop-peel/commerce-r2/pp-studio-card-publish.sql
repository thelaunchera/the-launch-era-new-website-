BEGIN;
CREATE OR REPLACE FUNCTION public.pp_studio_card_publish(p_subject uuid, p_design_id text, p_verified_files jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE c public.shop_card_design_catalog%ROWTYPE; lang text; a public.shop_vintage_card_artwork%ROWTYPE; o public.pop_peel_r2_objects%ROWTYPE; preview_path text; expected jsonb:='[]'::jsonb; item jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_design_id IS NULL OR p_design_id !~ '^vintage-new-studio-[a-z0-9]+(-[a-z0-9]+)*$' OR length(p_design_id)>96 OR jsonb_typeof(p_verified_files) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid publication payload' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(p_verified_files)<>4 THEN RAISE EXCEPTION 'Four physical receipts required' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-card:'||p_design_id,0));
 SELECT * INTO c FROM public.shop_card_design_catalog WHERE design_id=p_design_id FOR UPDATE;
 IF NOT FOUND OR c.status<>'draft' THEN RAISE EXCEPTION 'Draft required' USING ERRCODE='23505'; END IF;
 FOREACH lang IN ARRAY ARRAY['en','es'] LOOP
  SELECT * INTO a FROM public.shop_vintage_card_artwork WHERE design_id=p_design_id AND language=lang FOR UPDATE;
  IF NOT FOUND OR a.verified_at IS NULL OR a.verified_sha256 IS NULL OR a.verified_sha256 !~ '^[a-f0-9]{64}$' OR a.expected_bytes NOT BETWEEN 10000 AND 20971520 THEN RAISE EXCEPTION 'Both language artworks must be verified' USING ERRCODE='22023'; END IF;
  SELECT * INTO o FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-card-delivery' AND object_path=a.object_path FOR UPDATE;
  IF NOT FOUND OR o.status<>'verified' OR o.verified_at IS NULL OR o.sha256 IS DISTINCT FROM a.verified_sha256 OR o.source_bytes IS DISTINCT FROM a.expected_bytes OR o.mime_type IS NULL OR o.mime_type NOT IN ('image/jpeg','image/png') OR o.r2_key IS DISTINCT FROM ('card-delivery/'||a.object_path) OR a.object_path IS DISTINCT FROM ('vintage/'||lang||'/'||substring(p_design_id FROM 9)||'/'||o.sha256||CASE WHEN o.mime_type='image/png' THEN '.png' ELSE '.jpg' END) THEN RAISE EXCEPTION 'Original receipt invalid' USING ERRCODE='22023'; END IF;
  expected:=expected||jsonb_build_array(jsonb_build_object('language',lang,'kind','original','r2_key',o.r2_key,'sha256',o.sha256,'size',o.source_bytes,'mime_type',o.mime_type));
  preview_path:=CASE WHEN lang='en' THEN c.preview_path_en ELSE c.preview_path_es END;
  SELECT * INTO o FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-previews' AND object_path=preview_path FOR UPDATE;
  IF NOT FOUND OR o.status<>'verified' OR o.verified_at IS NULL OR o.sha256 IS NULL OR o.sha256 !~ '^[a-f0-9]{64}$' OR o.source_bytes NOT BETWEEN 10000 AND 1048576 OR o.mime_type IS DISTINCT FROM 'image/jpeg' OR o.r2_key IS DISTINCT FROM ('previews/'||preview_path) OR preview_path IS DISTINCT FROM ('card-catalog/'||p_design_id||'/'||lang||'/'||o.sha256||'.jpg') THEN RAISE EXCEPTION 'Both language previews must be verified' USING ERRCODE='22023'; END IF;
  expected:=expected||jsonb_build_array(jsonb_build_object('language',lang,'kind','preview','r2_key',o.r2_key,'sha256',o.sha256,'size',o.source_bytes,'mime_type',o.mime_type));
 END LOOP;
 IF NOT (expected @> p_verified_files AND p_verified_files @> expected) THEN RAISE EXCEPTION 'Physical receipts do not match' USING ERRCODE='22023'; END IF;
 -- Published artwork must be versioned before a checkout can reference it.
 INSERT INTO public.pp_card_artwork_versions
  (design_id,language,version_no,bucket_id,object_path,r2_key,sha256,size_bytes,mime_type,verified_at)
 SELECT artwork.design_id,artwork.language,1,ledger.bucket_id,ledger.object_path,ledger.r2_key,ledger.sha256,ledger.source_bytes,ledger.mime_type,ledger.verified_at
 FROM public.shop_vintage_card_artwork artwork
 JOIN public.pop_peel_r2_objects ledger
   ON ledger.bucket_id='pop-peel-card-delivery' AND ledger.object_path=artwork.object_path
 WHERE artwork.design_id=p_design_id AND artwork.language IN ('en','es')
   AND ledger.status='verified' AND ledger.verified_at IS NOT NULL
   AND ledger.sha256=artwork.verified_sha256 AND ledger.source_bytes=artwork.expected_bytes
 ON CONFLICT (design_id,language,version_no) DO NOTHING;
 IF (SELECT count(*) FROM public.shop_vintage_card_artwork artwork
     JOIN public.pp_card_artwork_versions v ON v.design_id=artwork.design_id AND v.language=artwork.language
       AND v.object_path=artwork.object_path AND v.sha256=artwork.verified_sha256 AND v.size_bytes=artwork.expected_bytes
     WHERE artwork.design_id=p_design_id AND artwork.language IN ('en','es'))<>2 THEN
  RAISE EXCEPTION 'Both artwork versions must be registered' USING ERRCODE='23514';
 END IF;
 UPDATE public.shop_card_design_catalog SET status='published',updated_at=clock_timestamp() WHERE design_id=p_design_id AND status='draft';
 RETURN jsonb_build_object('design_id',p_design_id,'status','published');
END;
$function$
;

CREATE OR REPLACE FUNCTION public.pp_studio_card_publish_source(p_subject uuid, p_design_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE c public.shop_card_design_catalog%ROWTYPE; lang text; a public.shop_vintage_card_artwork%ROWTYPE; o public.pop_peel_r2_objects%ROWTYPE; preview_path text; expected jsonb:='[]'::jsonb; item jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
 IF p_design_id IS NULL OR p_design_id !~ '^vintage-new-studio-[a-z0-9]+(-[a-z0-9]+)*$' OR length(p_design_id)>96 THEN RAISE EXCEPTION 'Invalid publication payload' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-card:'||p_design_id,0));
 SELECT * INTO c FROM public.shop_card_design_catalog WHERE design_id=p_design_id FOR UPDATE;
 IF NOT FOUND OR c.status<>'draft' THEN RAISE EXCEPTION 'Draft required' USING ERRCODE='23505'; END IF;
 FOREACH lang IN ARRAY ARRAY['en','es'] LOOP
  SELECT * INTO a FROM public.shop_vintage_card_artwork WHERE design_id=p_design_id AND language=lang FOR UPDATE;
  IF NOT FOUND OR a.verified_at IS NULL OR a.verified_sha256 IS NULL OR a.verified_sha256 !~ '^[a-f0-9]{64}$' OR a.expected_bytes NOT BETWEEN 10000 AND 20971520 THEN RAISE EXCEPTION 'Both language artworks must be verified' USING ERRCODE='22023'; END IF;
  SELECT * INTO o FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-card-delivery' AND object_path=a.object_path FOR UPDATE;
  IF NOT FOUND OR o.status<>'verified' OR o.verified_at IS NULL OR o.sha256 IS DISTINCT FROM a.verified_sha256 OR o.source_bytes IS DISTINCT FROM a.expected_bytes OR o.mime_type IS NULL OR o.mime_type NOT IN ('image/jpeg','image/png') OR o.r2_key IS DISTINCT FROM ('card-delivery/'||a.object_path) OR a.object_path IS DISTINCT FROM ('vintage/'||lang||'/'||substring(p_design_id FROM 9)||'/'||o.sha256||CASE WHEN o.mime_type='image/png' THEN '.png' ELSE '.jpg' END) THEN RAISE EXCEPTION 'Original receipt invalid' USING ERRCODE='22023'; END IF;
  expected:=expected||jsonb_build_array(jsonb_build_object('language',lang,'kind','original','r2_key',o.r2_key,'sha256',o.sha256,'size',o.source_bytes,'mime_type',o.mime_type));
  preview_path:=CASE WHEN lang='en' THEN c.preview_path_en ELSE c.preview_path_es END;
  SELECT * INTO o FROM public.pop_peel_r2_objects WHERE bucket_id='pop-peel-previews' AND object_path=preview_path FOR UPDATE;
  IF NOT FOUND OR o.status<>'verified' OR o.verified_at IS NULL OR o.sha256 IS NULL OR o.sha256 !~ '^[a-f0-9]{64}$' OR o.source_bytes NOT BETWEEN 10000 AND 1048576 OR o.mime_type IS DISTINCT FROM 'image/jpeg' OR o.r2_key IS DISTINCT FROM ('previews/'||preview_path) OR preview_path IS DISTINCT FROM ('card-catalog/'||p_design_id||'/'||lang||'/'||o.sha256||'.jpg') THEN RAISE EXCEPTION 'Both language previews must be verified' USING ERRCODE='22023'; END IF;
  expected:=expected||jsonb_build_array(jsonb_build_object('language',lang,'kind','preview','r2_key',o.r2_key,'sha256',o.sha256,'size',o.source_bytes,'mime_type',o.mime_type));
 END LOOP;
 RETURN expected;
END;
$function$
;
REVOKE ALL ON FUNCTION public.pp_studio_card_publish(uuid,text,jsonb),public.pp_studio_card_publish_source(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_card_publish(uuid,text,jsonb),public.pp_studio_card_publish_source(uuid,text) TO pp_worker;
COMMIT;
