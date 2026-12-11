-- Authorize only decorations belonging to the exact purchased card.
-- Return an internal source manifest; never serve these originals to a browser.
BEGIN;
CREATE FUNCTION public.pp_private_card_decor_manifest(p_share uuid,p_token text,p_key text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE m jsonb; v jsonb; id text; r record; result jsonb:='[]'::jsonb; seen text[]:=ARRAY[]::text[];
BEGIN
 m:=public.pp_private_card_personalization_manifest(p_share,p_token,p_key);
 IF m IS NULL OR m->>'kind' IS DISTINCT FROM 'personalized' THEN RETURN NULL; END IF;
 IF NOT (m->'settings' ? 'stickers') THEN RETURN result; END IF;
 IF jsonb_typeof(m#>'{settings,stickers}') IS DISTINCT FROM 'array' OR jsonb_array_length(m#>'{settings,stickers}')>2 THEN RETURN NULL; END IF;
 IF m#>'{settings,frontOnly}'='true'::jsonb AND jsonb_array_length(m#>'{settings,stickers}')>0 THEN RETURN NULL; END IF;
 FOR v IN SELECT value FROM jsonb_array_elements(m#>'{settings,stickers}') LOOP
  id:=v->>'id';
  IF jsonb_typeof(v) IS DISTINCT FROM 'object' OR id IS NULL OR id !~ '^[a-z0-9][a-z0-9_-]{0,159}$' OR id=ANY(seen) THEN RETURN NULL; END IF;
  IF jsonb_typeof(v->'x') IS DISTINCT FROM 'number' OR jsonb_typeof(v->'y') IS DISTINCT FROM 'number' OR jsonb_typeof(v->'size') IS DISTINCT FROM 'number' OR jsonb_typeof(v->'rotation') IS DISTINCT FROM 'number' THEN RETURN NULL; END IF;
  IF (v->>'x')::numeric NOT BETWEEN 0 AND 100 OR (v->>'y')::numeric NOT BETWEEN 0 AND 100 OR (v->>'size')::numeric NOT BETWEEN 8 AND 60 OR (v->>'rotation')::numeric NOT BETWEEN -180 AND 180 THEN RETURN NULL; END IF;
  SELECT o.r2_key,o.source_bytes,o.mime_type,o.sha256 INTO r
   FROM public.shop_card_bonus_catalog b JOIN public.shop_catalog c ON c.public_id=b.public_id
   JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-originals' AND o.object_path=c.storage_path
   WHERE b.public_id=id AND c.published AND c.sale_enabled AND c.original_verified AND c.preview_qa='passed'
   AND o.status='verified' AND o.verified_at IS NOT NULL AND o.r2_key='originals/'||c.storage_path AND o.mime_type='image/png'
   AND o.source_bytes BETWEEN 33 AND 5242880 AND o.sha256 ~ '^[a-f0-9]{64}$';
  IF NOT FOUND THEN RETURN NULL; END IF;
  seen:=array_append(seen,id);
  result:=result||jsonb_build_array(jsonb_build_object('id',id,'key',r.r2_key,'bytes',r.source_bytes,'mime',r.mime_type,'sha256',r.sha256));
 END LOOP;
 RETURN result;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_private_card_decor_manifest(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_card_decor_manifest(uuid,text,text) TO pp_worker;
COMMIT;
