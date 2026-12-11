-- Draft recovery requires the exact two existing UUID capabilities. Never expose a purchased card through this endpoint.
BEGIN;
CREATE FUNCTION public.pp_card_draft_manifest(p_key uuid,p_ref uuid,p_cover_only boolean)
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
