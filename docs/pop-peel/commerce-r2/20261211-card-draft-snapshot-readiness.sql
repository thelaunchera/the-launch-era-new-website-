-- Install only after 20261211-card-decor-snapshots.sql. Preserve existing checkout and public routes.
-- Neon-only reservation and atomic verified-media publication. Worker-only.
-- Preserve the existing card_key/ref contract and existing draft quotas.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_stage_card_personalization(p_key uuid,p_settings jsonb,p_audio_mime text,p_audio_bytes integer,p_photo_mime text,p_photo_bytes integer,p_cover_only boolean DEFAULT false)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE rid uuid; cover_ref uuid;
BEGIN
 IF p_key IS NULL OR p_cover_only IS NULL OR p_settings IS NULL OR jsonb_typeof(p_settings)<>'object' OR octet_length(p_settings::text)>4096 OR p_audio_bytes IS NULL OR p_photo_bytes IS NULL THEN RAISE EXCEPTION 'Invalid draft'; END IF;
 IF p_audio_bytes NOT BETWEEN 0 AND 2097152 OR p_photo_bytes NOT BETWEEN 0 AND 360000 OR (p_audio_bytes=0) IS DISTINCT FROM (p_audio_mime IS NULL) OR (p_photo_bytes=0) IS DISTINCT FROM (p_photo_mime IS NULL) THEN RAISE EXCEPTION 'Invalid media'; END IF;
 IF p_audio_bytes>0 AND (p_audio_bytes<16 OR p_audio_mime NOT IN ('audio/mp4','audio/webm','audio/mpeg','audio/ogg','audio/wav')) THEN RAISE EXCEPTION 'Invalid audio'; END IF;
 IF p_photo_bytes>0 AND (p_photo_bytes<128 OR p_photo_mime<>'image/jpeg') THEN RAISE EXCEPTION 'Invalid photo'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('pop-peel-card-extras-quota',0));
 IF EXISTS(SELECT 1 FROM public.shop_order_cards c WHERE c.card_key=p_key::text) THEN RAISE EXCEPTION 'Card already assigned'; END IF;
 IF p_cover_only THEN
  IF p_settings<>'{}'::jsonb OR p_audio_bytes<>0 OR p_photo_bytes<128 THEN RAISE EXCEPTION 'Invalid cover'; END IF;
  p_settings:='{"coverDraftOnly":true,"coverReady":false}'::jsonb;
 ELSE
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_settings) k WHERE k NOT IN ('frontOnly','frontText','coverRef','atelierDesign','font','color','audioKind','reveal','curtain','intro','back','stickers')) THEN RAISE EXCEPTION 'Invalid settings'; END IF;
  IF p_settings#>'{back,photo}' IS NOT NULL AND p_settings#>>'{back,photo}' IS DISTINCT FROM '' THEN RAISE EXCEPTION 'Inline media forbidden'; END IF;
  IF p_settings->'frontOnly'='true'::jsonb AND (p_audio_bytes<>0 OR p_photo_bytes<>0) THEN RAISE EXCEPTION 'Invalid front-only draft'; END IF;
  IF p_settings ? 'coverRef' THEN
   IF coalesce(p_settings->>'coverRef','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION 'Invalid cover'; END IF;
   cover_ref:=(p_settings->>'coverRef')::uuid;
   IF NOT EXISTS(SELECT 1 FROM public.shop_card_extras_drafts d JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-card-delivery' AND o.object_path='photo/'||d.ref::text AND o.r2_key='card-delivery/photo/'||d.ref::text WHERE d.ref=cover_ref AND d.card_key=p_key AND NOT d.ready AND d.settings->'coverDraftOnly'='true'::jsonb AND d.settings->'coverReady'='true'::jsonb AND o.status='verified' AND o.verified_at IS NOT NULL AND o.source_bytes=d.photo_bytes AND o.mime_type=d.photo_mime AND o.sha256 ~ '^[a-f0-9]{64}$') THEN RAISE EXCEPTION 'Cover unavailable'; END IF;
  END IF;
 END IF;
 IF p_settings ? 'stickers' THEN
  IF jsonb_typeof(p_settings->'stickers') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid decorations'; END IF;
  IF jsonb_array_length(p_settings->'stickers')>2 OR (p_settings->'frontOnly'='true'::jsonb AND jsonb_array_length(p_settings->'stickers')>0) THEN RAISE EXCEPTION 'Invalid decorations'; END IF;
 END IF;
 -- Existing quota function performs the global and daily reservations under the same lock.
 rid:=public.shop_stage_card_extras_v2(p_key,p_settings,p_audio_mime,p_audio_bytes,p_photo_mime,p_photo_bytes);
 -- New Worker drafts are never ready until the finalization transaction completes.
 UPDATE public.shop_card_extras_drafts SET ready=false WHERE ref=rid AND card_key=p_key;
 RETURN rid;
END;
$fn$;
CREATE OR REPLACE FUNCTION public.pp_finalize_card_personalization(p_key uuid,p_ref uuid,p_audio_sha text,p_photo_sha text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE d public.shop_card_extras_drafts%ROWTYPE; kind text; v_path text; v_sha text; v_mime text; v_bytes integer;
BEGIN
 IF p_key IS NULL OR p_ref IS NULL THEN RETURN false; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('pop-peel-card-extras-quota',0));
 SELECT * INTO d FROM public.shop_card_extras_drafts WHERE ref=p_ref AND card_key=p_key FOR UPDATE;
 IF NOT FOUND OR EXISTS(SELECT 1 FROM public.shop_order_cards c WHERE c.card_key=p_key::text OR c.extras_ref=p_ref) THEN RETURN false; END IF;
 IF public.pp_card_decor_snapshot_manifest(p_ref,d.settings->'stickers') IS NULL THEN RETURN false; END IF;
 IF (d.audio_bytes=0 AND p_audio_sha IS NOT NULL) OR (d.photo_bytes=0 AND p_photo_sha IS NOT NULL) OR (d.audio_bytes>0 AND coalesce(p_audio_sha,'') !~ '^[a-f0-9]{64}$') OR (d.photo_bytes>0 AND coalesce(p_photo_sha,'') !~ '^[a-f0-9]{64}$') THEN RETURN false; END IF;
 FOR kind IN SELECT unnest(ARRAY['audio','photo']) LOOP
  IF kind='audio' THEN v_bytes:=d.audio_bytes;v_mime:=d.audio_mime;v_sha:=p_audio_sha; ELSE v_bytes:=d.photo_bytes;v_mime:=d.photo_mime;v_sha:=p_photo_sha; END IF;
  IF v_bytes=0 THEN CONTINUE; END IF;
  v_path:=kind||'/'||p_ref::text;
  INSERT INTO public.pop_peel_r2_objects(bucket_id,object_path,r2_key,source_bytes,mime_type,sha256,status,attempts,copied_at,verified_at,updated_at)
   VALUES('pop-peel-card-delivery',v_path,'card-delivery/'||v_path,v_bytes,v_mime,v_sha,'verified',1,now(),now(),now()) ON CONFLICT (bucket_id,object_path) DO NOTHING;
  IF NOT EXISTS(SELECT 1 FROM public.pop_peel_r2_objects o WHERE o.bucket_id='pop-peel-card-delivery' AND o.object_path=v_path AND o.r2_key='card-delivery/'||v_path AND o.source_bytes=v_bytes AND o.mime_type=v_mime AND o.sha256=v_sha AND o.status='verified' AND o.verified_at IS NOT NULL) THEN RAISE EXCEPTION 'Media conflict'; END IF;
 END LOOP;
 IF d.settings->'coverDraftOnly'='true'::jsonb THEN
  UPDATE public.shop_card_extras_drafts SET settings=jsonb_set(settings,'{coverReady}','true'::jsonb),ready=false WHERE ref=p_ref;
 ELSE UPDATE public.shop_card_extras_drafts SET ready=true WHERE ref=p_ref; END IF;
 RETURN true;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_stage_card_personalization(uuid,jsonb,text,integer,text,integer,boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_finalize_card_personalization(uuid,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_stage_card_personalization(uuid,jsonb,text,integer,text,integer,boolean) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_finalize_card_personalization(uuid,uuid,text,text) TO pp_worker;
CREATE OR REPLACE FUNCTION public.pp_card_draft_manifest(p_key uuid,p_ref uuid,p_cover_only boolean)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE d public.shop_card_extras_drafts%ROWTYPE; c public.shop_card_extras_drafts%ROWTYPE; r public.pop_peel_r2_objects%ROWTYPE; v jsonb; a jsonb:='{}'::jsonb; kind text; rid uuid; n integer; mime text; path text;
BEGIN
 IF p_key IS NULL OR p_ref IS NULL OR p_cover_only IS NULL THEN RETURN jsonb_build_object('route','denied'); END IF;
 SELECT * INTO d FROM public.shop_card_extras_drafts WHERE ref=p_ref;
 IF NOT FOUND THEN RETURN jsonb_build_object('route','legacy'); END IF;
 IF d.card_key<>p_key OR EXISTS(SELECT 1 FROM public.shop_order_cards x WHERE x.card_key=p_key::text OR x.extras_ref=p_ref) THEN RETURN jsonb_build_object('route','denied'); END IF;
 IF p_cover_only THEN
  IF d.ready OR d.settings->'coverDraftOnly' IS DISTINCT FROM 'true'::jsonb OR d.settings->'coverReady' IS DISTINCT FROM 'true'::jsonb THEN RETURN jsonb_build_object('route','denied'); END IF;
  c:=d;
 ELSE
  IF NOT d.ready OR d.settings ? 'coverDraftOnly' THEN RETURN jsonb_build_object('route','denied'); END IF;
  IF public.pp_card_decor_snapshot_manifest(p_ref,d.settings->'stickers') IS NULL THEN RETURN jsonb_build_object('route','denied'); END IF;
  IF d.settings ? 'coverRef' THEN
   IF coalesce(d.settings->>'coverRef','') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RETURN jsonb_build_object('route','denied'); END IF;
   SELECT * INTO c FROM public.shop_card_extras_drafts WHERE ref=(d.settings->>'coverRef')::uuid AND card_key=p_key AND NOT ready AND settings->'coverDraftOnly'='true'::jsonb AND settings->'coverReady'='true'::jsonb;
   IF NOT FOUND THEN RETURN jsonb_build_object('route','denied'); END IF;
  END IF;
 END IF;
 IF c.ref IS NOT NULL AND (c.photo_bytes NOT BETWEEN 128 AND 360000 OR c.photo_mime IS DISTINCT FROM 'image/jpeg') THEN RETURN jsonb_build_object('route','denied'); END IF;
 FOR kind IN SELECT unnest(ARRAY['photo','audio','cover']) LOOP
  IF kind='cover' THEN rid:=c.ref;n:=coalesce(c.photo_bytes,0);mime:=c.photo_mime;
  ELSIF p_cover_only THEN CONTINUE;
  ELSIF kind='photo' THEN rid:=d.ref;n:=d.photo_bytes;mime:=d.photo_mime;
  ELSE rid:=d.ref;n:=d.audio_bytes;mime:=d.audio_mime; END IF;
  IF n=0 THEN CONTINUE; END IF;
  path:=(CASE WHEN kind='audio' THEN 'audio/' ELSE 'photo/' END)||rid::text;
  SELECT * INTO r FROM public.pop_peel_r2_objects o WHERE o.bucket_id='pop-peel-card-delivery' AND o.object_path=path AND o.r2_key='card-delivery/'||path AND o.status='verified' AND o.verified_at IS NOT NULL AND o.source_bytes=n AND o.mime_type=mime AND o.sha256 ~ '^[a-f0-9]{64}$';
  IF NOT FOUND THEN RETURN jsonb_build_object('route','denied'); END IF;
  a:=a||jsonb_build_object(kind,jsonb_build_object('key',r.r2_key,'bytes',r.source_bytes,'mime',r.mime_type,'sha256',r.sha256));
 END LOOP;
 SELECT coalesce(jsonb_object_agg(k,val),'{}'::jsonb) INTO v FROM jsonb_each(d.settings) e(k,val) WHERE k IN ('frontOnly','frontText','coverRef','atelierDesign','font','color','audioKind','reveal','curtain','intro','back','stickers');
 RETURN jsonb_build_object('route','worker','settings',v,'media',a);
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_card_draft_manifest(uuid,uuid,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_card_draft_manifest(uuid,uuid,boolean) TO pp_worker;
COMMIT;
