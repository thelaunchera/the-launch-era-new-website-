-- Peel card inside the Card Club. Replaces six existing functions in place (same signatures, owners and grants); no table or data changes.
-- The card cannot be quoted until studio_settings.pop_peel_card_pricing.prices.peel exists. Setting that price is a separate owner decision.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_stage_card_personalization(p_key uuid, p_settings jsonb, p_audio_mime text, p_audio_bytes integer, p_photo_mime text, p_photo_bytes integer, p_cover_only boolean DEFAULT false)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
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
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_settings) k WHERE k NOT IN ('frontOnly','frontText','coverRef','atelierDesign','font','color','audioKind','reveal','curtain','intro','back','stickers','peel')) THEN RAISE EXCEPTION 'Invalid settings'; END IF;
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
$function$;
CREATE OR REPLACE FUNCTION public.pp_card_draft_manifest(p_key uuid, p_ref uuid, p_cover_only boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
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
 SELECT coalesce(jsonb_object_agg(k,val),'{}'::jsonb) INTO v FROM jsonb_each(d.settings) e(k,val) WHERE k IN ('frontOnly','frontText','coverRef','atelierDesign','font','color','audioKind','reveal','curtain','intro','back','stickers','peel');
 RETURN jsonb_build_object('route','worker','settings',v,'media',a);
END;
$function$;
CREATE OR REPLACE FUNCTION public.pp_private_card_personalization_manifest(p_share uuid, p_token text, p_key text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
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
  WHERE x.id=item.order_id AND NOT x.is_test AND x.status IN ('paid','fulfilled') AND (a.payment_confirmed_at IS NOT NULL OR pop_peel_private.pp_card_test_entitled(a.order_id)) AND a.access_revoked_at IS NULL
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
 WHERE k IN ('frontOnly','frontText','atelierDesign','font','color','audioKind','reveal','curtain','intro','back','stickers','peel');
 RETURN jsonb_build_object('kind','personalized','settings',settings,'media',media);
END;
$function$;
CREATE OR REPLACE FUNCTION public.pp_card_quote_r2_ready(p_key text, p_ref text, p_format text, p_design text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
DECLARE m jsonb; s jsonb; media jsonb;
BEGIN
 IF coalesce(p_key,'') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR coalesce(p_ref,'') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR p_format IS NULL OR p_format NOT IN ('digital','print','animated') OR p_design IS NULL THEN RETURN false; END IF;
 m:=public.pp_card_draft_manifest(p_key::uuid,p_ref::uuid,false);
 IF m->>'route' IS DISTINCT FROM 'worker' THEN RETURN false; END IF;
 s:=m->'settings';media:=m->'media';
 IF (p_design='vintage-new-personal-cover') IS DISTINCT FROM (media ? 'cover') THEN RETURN false; END IF;
 -- A peel design and peel settings must arrive together, for the same occasion.
 IF (p_design LIKE 'peel-%') IS DISTINCT FROM (s ? 'peel') THEN RETURN false; END IF;
 IF s ? 'peel' AND (p_format<>'animated' OR 'peel-'||coalesce(s#>>'{peel,occ}','') IS DISTINCT FROM p_design) THEN RETURN false; END IF;
 IF p_format<>'animated' THEN
  IF s->'frontOnly' IS DISTINCT FROM 'true'::jsonb OR (media ? 'audio') OR (media ? 'photo') OR (s - 'frontOnly' - 'frontText' - 'coverRef')<>'{}'::jsonb THEN RETURN false; END IF;
  IF p_design<>'vintage-new-personal-cover' AND length(btrim(coalesce(s#>>'{frontText,text}',''))) NOT BETWEEN 1 AND 240 THEN RETURN false; END IF;
 END IF;
 IF public.pp_card_decor_snapshot_manifest(p_ref::uuid,s->'stickers') IS NULL THEN RETURN false; END IF;
 RETURN true;
END;
$function$;
CREATE OR REPLACE FUNCTION public.shop_quote_cards(p_cards jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare c jsonb; cfg jsonb; cents integer; total integer:=0; normalized jsonb:='[]'; lines jsonb:='[]'; keys text[]:=array[]::text[];
begin
 if p_cards is null then p_cards:='[]'; end if;
 if jsonb_typeof(p_cards)<>'array' then raise exception 'Invalid cards'; end if;
 if jsonb_array_length(p_cards)>100 then raise exception 'Too many cards'; end if;
 select value into cfg from public.studio_settings where key='pop_peel_card_pricing';
 for c in select value from jsonb_array_elements(p_cards) loop
  if jsonb_typeof(c)<>'object' or coalesce(c->>'key','') !~ '^[a-zA-Z0-9-]{1,80}$' or c->>'key'=any(keys)
    or (coalesce(c->>'id','') not in ('birthday','coffee','thanks','love','proud','holiday','cherries','ribbon','disco','letter','hug','mistletoe') and not (coalesce(c->>'id','') in ('vintage-birthday','vintage-love','vintage-coffee','vintage-thanks','vintage-bloom','vintage-celebration','vintage-merci','vintage-mindful','vintage-swans','vintage-sweet') and public.shop_vintage_card_assets_ready()) and not exists (select 1 from jsonb_array_elements(public.shop_card_club_new_ready()) r where r->>'id'=c->>'id' and r->>'lang'=c->>'lang') and coalesce(c->>'id','')<>'vintage-new-personal-cover' and not (coalesce(c->>'id','') ~ '^peel-(cumple|boda|navidad|baby|genero|nuevo|quince|grado)$' and c->>'format'='animated'))
    or coalesce(c->>'format','') not in ('digital','print','animated')
    or coalesce(c->>'lang','') not in ('en','es')
    or coalesce(c->>'bg','') !~ '^(original|rose|butter|sage|lavender|blue|berry|ivory)(~(rose|ivory|sage|lavender|blue|berry|black)~(rose|gold|silver|berry|black))?$'
    or jsonb_typeof(c->'to') is distinct from 'string' or jsonb_typeof(c->'from') is distinct from 'string' or jsonb_typeof(c->'message') is distinct from 'string'
    or length(c->>'to')>120 or length(c->>'from')>120 or length(c->>'message')>6000 then raise exception 'Invalid card customization'; end if;
  if c->>'extras_ref' is not null or c->>'id'='vintage-new-personal-cover' or c->>'id' like 'peel-%' then
    if not public.pp_card_quote_r2_ready(c->>'key',c->>'extras_ref',c->>'format',c->>'id') then raise exception 'Card personalization unavailable'; end if;
  end if;
 cents:=(cfg->'prices'->>(case when c->>'id' like 'peel-%' then 'peel' else c->>'format' end))::integer;
  if cents is null or cents<1 or cents>1000000 then raise exception 'Card price unavailable'; end if;
  keys:=array_append(keys,c->>'key'); total:=total+cents;
  normalized:=normalized||jsonb_build_array(jsonb_build_object('key',c->>'key','id',c->>'id','format',c->>'format','lang',c->>'lang','bg',c->>'bg','to',c->>'to','from',c->>'from','message',c->>'message','price_cents',cents,'extras_ref',c->>'extras_ref'));
  lines:=lines||jsonb_build_array(jsonb_build_object('name','Pop & Peel greeting card - '||(case when c->>'id' like 'peel-%' then 'peel-open' else c->>'format' end),'amount',cents));
 end loop;
 return jsonb_build_object('total',total,'cards',normalized,'lines',lines);
end $function$;
CREATE OR REPLACE FUNCTION public.pp_studio_card_prices_write(p_subject uuid, p_expected jsonb, p_prices jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE current_value jsonb; k text; v jsonb;
BEGIN
IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
IF jsonb_typeof(p_prices) IS DISTINCT FROM 'object' OR NOT (p_prices ?& ARRAY['digital','print','animated']) OR EXISTS (SELECT 1 FROM jsonb_object_keys(p_prices) x WHERE x NOT IN ('digital','print','animated','peel')) THEN RAISE EXCEPTION 'invalid_prices' USING ERRCODE='22023'; END IF;
FOR k,v IN SELECT key,value FROM jsonb_each(p_prices) LOOP
IF jsonb_typeof(v) IS DISTINCT FROM 'number' OR v::text !~ '^[0-9]{1,7}$' OR (v::text)::integer NOT BETWEEN 1 AND 1000000 THEN RAISE EXCEPTION 'invalid_price' USING ERRCODE='22023'; END IF;
END LOOP;
SELECT value INTO current_value FROM public.studio_settings WHERE key='pop_peel_card_pricing' FOR UPDATE;
IF NOT FOUND OR jsonb_typeof(current_value) IS DISTINCT FROM 'object' OR current_value->>'currency' IS DISTINCT FROM 'usd' THEN RAISE EXCEPTION 'setting_unavailable' USING ERRCODE='22023'; END IF;
IF current_value->'prices' IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'prices_changed' USING ERRCODE='40001'; END IF;
-- An older price form that does not know the peel card must not erase its price.
IF NOT p_prices ? 'peel' AND current_value->'prices' ? 'peel' THEN p_prices:=p_prices||jsonb_build_object('peel',current_value->'prices'->'peel'); END IF;
IF current_value->'prices'=p_prices THEN RETURN current_value; END IF;
UPDATE public.studio_settings SET value=jsonb_set(current_value,'{prices}',p_prices,false) WHERE key='pop_peel_card_pricing' RETURNING value INTO current_value;
RETURN current_value;
END $function$;
COMMIT;
