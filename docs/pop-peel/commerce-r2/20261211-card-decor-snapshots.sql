-- Immutable decoration source receipts. Never rewrite a purchased snapshot from the current catalog.
BEGIN;
CREATE TABLE public.pp_card_decor_snapshots (
 draft_ref uuid NOT NULL REFERENCES public.shop_card_extras_drafts(ref) ON DELETE RESTRICT,
 position smallint NOT NULL CHECK(position BETWEEN 1 AND 2),
 sticker_id text NOT NULL CHECK(sticker_id ~ '^[a-z0-9][a-z0-9_-]{0,159}$'),
 source_key text NOT NULL CHECK(source_key ~ '^originals/[a-zA-Z0-9_./-]+[.]png$' AND position('..' IN source_key)=0),
 source_bytes integer NOT NULL CHECK(source_bytes BETWEEN 33 AND 5242880),
 sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 verified_at timestamptz,
 PRIMARY KEY(draft_ref,position),
 UNIQUE(draft_ref,sticker_id)
);
REVOKE ALL ON TABLE public.pp_card_decor_snapshots FROM PUBLIC,pp_worker;
CREATE FUNCTION public.pp_reserve_card_decor_snapshots(p_key uuid,p_ref uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE d public.shop_card_extras_drafts%ROWTYPE; v jsonb; r record; n integer:=0; a jsonb:='[]'; id text;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('pop-peel-card-extras-quota',0));
 SELECT * INTO d FROM public.shop_card_extras_drafts WHERE ref=p_ref AND card_key=p_key FOR UPDATE;
 IF NOT FOUND OR EXISTS(SELECT 1 FROM public.shop_order_cards WHERE card_key=p_key::text OR extras_ref=p_ref) THEN RETURN NULL; END IF;
 IF NOT (d.settings ? 'stickers') THEN RETURN a; END IF;
 IF jsonb_typeof(d.settings->'stickers') IS DISTINCT FROM 'array' OR jsonb_array_length(d.settings->'stickers')>2 OR (d.settings->'frontOnly'='true'::jsonb AND jsonb_array_length(d.settings->'stickers')>0) THEN RETURN NULL; END IF;
 FOR v IN SELECT value FROM jsonb_array_elements(d.settings->'stickers') LOOP
  n:=n+1;id:=v->>'id';
  IF id IS NULL OR id !~ '^[a-z0-9][a-z0-9_-]{0,159}$' OR NOT public.pp_card_stage_decor_allowed(jsonb_build_array(id)) THEN RAISE EXCEPTION 'Decoration unavailable'; END IF;
  SELECT o.r2_key,o.source_bytes,o.sha256 INTO STRICT r FROM public.shop_card_bonus_catalog b JOIN public.shop_catalog c ON c.public_id=b.public_id JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-originals' AND o.object_path=c.storage_path
  WHERE b.public_id=id AND c.published AND c.sale_enabled AND c.original_verified AND c.preview_qa='passed' AND o.status='verified' AND o.verified_at IS NOT NULL AND o.r2_key='originals/'||c.storage_path AND o.mime_type='image/png' AND o.source_bytes BETWEEN 33 AND 5242880 AND o.sha256 ~ '^[a-f0-9]{64}$';
  INSERT INTO public.pp_card_decor_snapshots(draft_ref,position,sticker_id,source_key,source_bytes,sha256) VALUES(p_ref,n,id,r.r2_key,r.source_bytes,r.sha256) ON CONFLICT(draft_ref,position) DO NOTHING;
  IF NOT EXISTS(SELECT 1 FROM public.pp_card_decor_snapshots s WHERE s.draft_ref=p_ref AND s.position=n AND s.sticker_id=id AND s.source_key=r.r2_key AND s.source_bytes=r.source_bytes AND s.sha256=r.sha256) THEN RAISE EXCEPTION 'Snapshot conflict'; END IF;
  a:=a||jsonb_build_array(jsonb_build_object('id',id,'key',r.r2_key,'bytes',r.source_bytes,'mime','image/png','sha256',r.sha256,'destination','originals/card-decor-versions/'||r.sha256||'.png'));
 END LOOP;
 RETURN a;
END;
$fn$;
CREATE FUNCTION public.pp_verify_card_decor_snapshot(p_key uuid,p_ref uuid,p_id text,p_sha text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('pop-peel-card-extras-quota',0));
 IF NOT EXISTS(SELECT 1 FROM public.shop_card_extras_drafts WHERE ref=p_ref AND card_key=p_key) OR EXISTS(SELECT 1 FROM public.shop_order_cards WHERE card_key=p_key::text OR extras_ref=p_ref) THEN RETURN false; END IF;
 UPDATE public.pp_card_decor_snapshots SET verified_at=coalesce(verified_at,now()) WHERE draft_ref=p_ref AND sticker_id=p_id AND sha256=p_sha;
 RETURN FOUND;
END;
$fn$;
CREATE FUNCTION public.pp_card_decor_snapshot_manifest(p_ref uuid,p_stickers jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE v jsonb; r public.pp_card_decor_snapshots%ROWTYPE; n integer:=0; a jsonb:='[]'; seen text[]:=ARRAY[]::text[]; id text;
BEGIN
 IF p_stickers IS NULL THEN p_stickers:='[]'; END IF;
 IF jsonb_typeof(p_stickers) IS DISTINCT FROM 'array' OR jsonb_array_length(p_stickers)>2 THEN RETURN NULL; END IF;
 FOR v IN SELECT value FROM jsonb_array_elements(p_stickers) LOOP
  n:=n+1;id:=v->>'id';
  IF jsonb_typeof(v) IS DISTINCT FROM 'object' OR id IS NULL OR id=ANY(seen) OR id !~ '^[a-z0-9][a-z0-9_-]{0,159}$' THEN RETURN NULL; END IF;
  IF jsonb_typeof(v->'x') IS DISTINCT FROM 'number' OR jsonb_typeof(v->'y') IS DISTINCT FROM 'number' OR jsonb_typeof(v->'size') IS DISTINCT FROM 'number' OR jsonb_typeof(v->'rotation') IS DISTINCT FROM 'number' THEN RETURN NULL; END IF;
  IF (v->>'x')::numeric NOT BETWEEN 0 AND 100 OR (v->>'y')::numeric NOT BETWEEN 0 AND 100 OR (v->>'size')::numeric NOT BETWEEN 8 AND 60 OR (v->>'rotation')::numeric NOT BETWEEN -180 AND 180 THEN RETURN NULL; END IF;
  SELECT * INTO r FROM public.pp_card_decor_snapshots WHERE draft_ref=p_ref AND position=n AND sticker_id=id AND verified_at IS NOT NULL;
  IF NOT FOUND THEN RETURN NULL; END IF;
  seen:=array_append(seen,id);
  a:=a||jsonb_build_array(jsonb_build_object('id',id,'key','originals/card-decor-versions/'||r.sha256||'.png','bytes',r.source_bytes,'mime','image/png','sha256',r.sha256));
 END LOOP;
 IF (SELECT count(*) FROM public.pp_card_decor_snapshots WHERE draft_ref=p_ref)<>n THEN RETURN NULL; END IF;
 RETURN a;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_reserve_card_decor_snapshots(uuid,uuid),public.pp_verify_card_decor_snapshot(uuid,uuid,text,text),public.pp_card_decor_snapshot_manifest(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_reserve_card_decor_snapshots(uuid,uuid),public.pp_verify_card_decor_snapshot(uuid,uuid,text,text) TO pp_worker;
COMMIT;
