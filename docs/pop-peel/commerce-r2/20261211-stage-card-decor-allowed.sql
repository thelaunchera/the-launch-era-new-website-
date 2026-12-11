BEGIN;
CREATE FUNCTION public.pp_card_stage_decor_allowed(p_ids jsonb)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE id text; seen text[]:=ARRAY[]::text[];
BEGIN
 IF jsonb_typeof(p_ids) IS DISTINCT FROM 'array' OR jsonb_array_length(p_ids)>2 THEN RETURN false; END IF;
 FOR id IN SELECT jsonb_array_elements_text(p_ids) LOOP
  IF id IS NULL OR id !~ '^[a-z0-9][a-z0-9_-]{0,159}$' OR id=ANY(seen) THEN RETURN false; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.shop_card_bonus_catalog b JOIN public.shop_catalog c ON c.public_id=b.public_id JOIN public.pop_peel_r2_objects o ON o.bucket_id='pop-peel-originals' AND o.object_path=c.storage_path WHERE b.public_id=id AND c.published AND c.sale_enabled AND c.original_verified AND c.preview_qa='passed' AND o.status='verified' AND o.verified_at IS NOT NULL AND o.r2_key='originals/'||c.storage_path AND o.mime_type='image/png' AND o.sha256 ~ '^[a-f0-9]{64}$' AND o.source_bytes BETWEEN 33 AND 5242880) THEN RETURN false; END IF;
  seen:=array_append(seen,id);
 END LOOP;
 RETURN true;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_card_stage_decor_allowed(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_card_stage_decor_allowed(jsonb) TO pp_worker;
COMMIT;
