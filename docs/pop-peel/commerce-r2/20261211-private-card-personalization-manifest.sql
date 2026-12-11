-- Neon only. Server-internal personalization manifest for an authorized purchased card.
-- Never expose this raw manifest to the browser. No change to payment, staging or existing readers.
BEGIN;
CREATE FUNCTION public.pp_private_card_personalization_manifest(p_share uuid,p_token text,p_key text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE item public.shop_order_cards%ROWTYPE;
 d public.shop_card_extras_drafts%ROWTYPE;
 cover public.shop_card_extras_drafts%ROWTYPE;
 o public.pop_peel_r2_objects%ROWTYPE;
 matches bigint; settings jsonb; media jsonb:='{}'::jsonb; kind text; object_ref uuid; expected_bytes integer; expected_mime text; v_path text;
BEGIN
 IF p_share IS NOT NULL AND p_token IS NULL AND p_key IS NULL THEN
  SELECT count(*) INTO matches FROM public.shop_order_cards c WHERE c.share_id=p_share;
  IF matches<>1 THEN RETURN NULL; END IF;
  SELECT c.* INTO item FROM public.shop_order_cards c WHERE c.share_id=p_share;
 ELSIF p_share IS NULL AND p_token ~ '^[A-Za-z0-9_-]{43}$' AND length(p_key) BETWEEN 1 AND 200 THEN
  SELECT count(*) INTO matches FROM public.shop_checkout_attempts a WHERE a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
  IF matches<>1 THEN RETURN NULL; END IF;
  SELECT c.* INTO item FROM public.shop_order_cards c JOIN public.shop_checkout_attempts a ON a.order_id=c.order_id
   WHERE c.card_key=p_key AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex');
 ELSE RETURN NULL;
 END IF;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.orders x JOIN public.shop_checkout_attempts a ON a.order_id=x.id
  WHERE x.id=item.order_id AND NOT x.is_test AND x.status IN ('paid','fulfilled') AND a.payment_confirmed_at IS NOT NULL AND a.access_revoked_at IS NULL
  AND (p_share IS NOT NULL OR a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex'))) THEN RETURN NULL; END IF;
 IF item.extras_ref IS NULL THEN
  IF item.design_id='vintage-new-personal-cover' THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('kind','standard');
 END IF;
 SELECT e.* INTO d FROM public.shop_card_extras_drafts e WHERE e.ref=item.extras_ref AND e.card_key::text=item.card_key AND e.ready;
 IF NOT FOUND OR jsonb_typeof(d.settings) IS DISTINCT FROM 'object' OR d.settings ? 'coverDraftOnly' THEN RETURN NULL; END IF;
 IF (item.design_id='vintage-new-personal-cover') IS DISTINCT FROM (d.settings ? 'coverRef') THEN RETURN NULL; END IF;
 IF d.settings ? 'coverRef' THEN
  IF coalesce(d.settings->>'coverRef','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RETURN NULL; END IF;
  SELECT e.* INTO cover FROM public.shop_card_extras_drafts e WHERE e.ref=(d.settings->>'coverRef')::uuid AND e.card_key=d.card_key AND NOT e.ready
   AND e.settings->'coverDraftOnly'='true'::jsonb AND e.settings->'coverReady'='true'::jsonb;
  IF NOT FOUND OR cover.photo_mime IS DISTINCT FROM 'image/jpeg' OR coalesce(cover.photo_bytes,0) NOT BETWEEN 128 AND 360000 THEN RETURN NULL; END IF;
 END IF;
 IF coalesce(d.photo_bytes,0)<0 OR coalesce(d.audio_bytes,0)<0 THEN RETURN NULL; END IF;
 IF d.settings->'frontOnly'='true'::jsonb AND (coalesce(d.photo_bytes,0)>0 OR coalesce(d.audio_bytes,0)>0) THEN RETURN NULL; END IF;
 FOR kind IN SELECT unnest(ARRAY['photo','audio','cover']) LOOP
  IF kind='photo' THEN object_ref:=d.ref;expected_bytes:=coalesce(d.photo_bytes,0);expected_mime:=d.photo_mime;
  ELSIF kind='audio' THEN object_ref:=d.ref;expected_bytes:=coalesce(d.audio_bytes,0);expected_mime:=d.audio_mime;
  ELSE object_ref:=cover.ref;expected_bytes:=coalesce(cover.photo_bytes,0);expected_mime:=cover.photo_mime; END IF;
  IF expected_bytes=0 THEN CONTINUE; END IF;
  IF kind='audio' THEN
   IF expected_bytes NOT BETWEEN 16 AND 2097152 OR expected_mime IS NULL OR expected_mime NOT IN ('audio/mp4','audio/webm','audio/mpeg','audio/ogg','audio/wav') THEN RETURN NULL; END IF;
  ELSIF expected_bytes NOT BETWEEN 128 AND 360000 OR expected_mime IS DISTINCT FROM 'image/jpeg' THEN RETURN NULL; END IF;
  v_path:=(CASE WHEN kind='audio' THEN 'audio/' ELSE 'photo/' END)||object_ref::text;
  SELECT r.* INTO o FROM public.pop_peel_r2_objects r WHERE r.bucket_id='pop-peel-card-delivery'
   AND r.object_path=v_path AND r.r2_key='card-delivery/'||v_path AND r.status='verified' AND r.verified_at IS NOT NULL
   AND r.source_bytes=expected_bytes AND r.mime_type=expected_mime AND r.sha256 ~ '^[a-f0-9]{64}$';
  IF NOT FOUND THEN RETURN NULL; END IF;
  media:=media||jsonb_build_object(kind,jsonb_build_object('key',o.r2_key,'bytes',o.source_bytes,'mime',o.mime_type,'sha256',o.sha256));
 END LOOP;
 -- Only known settings; Worker must normalize each field and separately authorize decoration assets.
 SELECT coalesce(jsonb_object_agg(k,v),'{}'::jsonb) INTO settings FROM jsonb_each(d.settings) e(k,v)
 WHERE k IN ('frontOnly','frontText','atelierDesign','font','color','audioKind','reveal','curtain','intro','back','stickers');
 RETURN jsonb_build_object('kind','personalized','settings',settings,'media',media);
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_private_card_personalization_manifest(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_card_personalization_manifest(uuid,text,text) TO pp_worker;
COMMIT;
