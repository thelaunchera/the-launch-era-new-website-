-- Administrative metadata-only edits, keyed by immutable sticker UUID.
CREATE OR REPLACE FUNCTION public.pp_studio_sticker_edit(p_subject uuid,p_id uuid,p_values jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE v_old public.stickers%ROWTYPE; v_slug text; v_title text; v_collection uuid; v_url text; v_status text; v_result jsonb; v_linked boolean;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_id IS NULL OR p_values IS NULL OR jsonb_typeof(p_values)<>'object' OR (p_values - ARRAY['slug','title','collection_id','drive_file_url','status'])<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_fields' USING ERRCODE='22023'; END IF;
 SELECT * INTO v_old FROM public.stickers WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'record_not_found' USING ERRCODE='22023'; END IF;
 v_slug:=CASE WHEN p_values?'slug' THEN btrim(p_values->>'slug') ELSE v_old.slug END;
 v_title:=CASE WHEN p_values?'title' THEN btrim(p_values->>'title') ELSE v_old.title END;
 v_collection:=CASE WHEN p_values?'collection_id' THEN nullif(p_values->>'collection_id','')::uuid ELSE v_old.collection_id END;
 v_url:=CASE WHEN p_values?'drive_file_url' THEN nullif(btrim(p_values->>'drive_file_url'),'') ELSE v_old.drive_file_url END;
 v_status:=CASE WHEN p_values?'status' THEN p_values->>'status' ELSE v_old.status END;
 IF v_slug IS NULL OR (v_slug IS DISTINCT FROM v_old.slug AND v_slug !~ '^[a-z0-9][a-z0-9_-]{0,139}$') OR v_title IS NULL OR length(v_title) NOT BETWEEN 1 AND 180 OR v_status IS NULL OR v_status NOT IN ('draft','ready','archived') OR (v_url IS DISTINCT FROM v_old.drive_file_url AND v_url IS NOT NULL AND (length(v_url)>2048 OR v_url !~ '^https://drive[.]google[.]com/')) THEN RAISE EXCEPTION 'invalid_values' USING ERRCODE='22023'; END IF;
 IF v_collection IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.collections WHERE id=v_collection) THEN RAISE EXCEPTION 'unknown_collection' USING ERRCODE='22023'; END IF;
 -- Lock linked catalog rows so concurrent review changes cannot race a library edit.
 PERFORM 1 FROM public.shop_catalog c WHERE c.sticker_id=p_id OR (v_old.storage_path IS NOT NULL AND c.storage_path=v_old.storage_path) ORDER BY c.public_id FOR UPDATE;
 v_linked:=FOUND;
 IF v_slug IS DISTINCT FROM v_old.slug AND (v_linked OR v_old.storage_path IS NOT NULL) THEN RAISE EXCEPTION 'immutable_asset_identifier' USING ERRCODE='22023'; END IF;
 IF v_linked AND v_status IS DISTINCT FROM v_old.status THEN RAISE EXCEPTION 'use_commercial_review' USING ERRCODE='22023'; END IF;
 IF v_status='ready' AND v_status IS DISTINCT FROM v_old.status THEN RAISE EXCEPTION 'use_verified_upload' USING ERRCODE='22023'; END IF;
 UPDATE public.stickers AS s SET slug=v_slug,title=v_title,collection_id=v_collection,drive_file_url=v_url,status=v_status WHERE s.id=p_id RETURNING to_jsonb(s) INTO v_result;
 -- Library title is independent of public marketing title; do not change commercial records.
 RETURN v_result;
END
$fn$;
REVOKE ALL ON FUNCTION public.pp_studio_sticker_edit(uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_sticker_edit(uuid,uuid,jsonb) TO pp_worker;
