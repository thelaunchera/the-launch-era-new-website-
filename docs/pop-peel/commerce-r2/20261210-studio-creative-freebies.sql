-- Owner-only Creative Starter Kit administration through the existing Pop & Peel Worker.
-- Public delivery remains unchanged; this API only reads requests and creates/edits resource metadata.
CREATE OR REPLACE FUNCTION public.pp_studio_creative_freebies_read(p_subject uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp
AS $fn$
DECLARE result jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501';
 END IF;
 SELECT jsonb_build_object(
  'resources',COALESCE((
   SELECT jsonb_agg(to_jsonb(r) || jsonb_build_object(
    'request_count',(SELECT count(*)::integer FROM public.pp_creative_freebie_requests q WHERE q.product=r.product AND q.language=r.language),
    'delivered_count',(SELECT count(*)::integer FROM public.pp_creative_freebie_requests q WHERE q.product=r.product AND q.language=r.language AND q.delivery_status='delivered')
   ) ORDER BY r.product,r.language)
   FROM public.pp_creative_freebie_resources r
  ),'[]'::jsonb),
  'requests',COALESCE((
   SELECT jsonb_agg(to_jsonb(q) ORDER BY q.requested_at DESC,q.id)
   FROM (SELECT id,product,language,email,requested_at,delivery_status,provider_message_id,marketing_consent
         FROM public.pp_creative_freebie_requests ORDER BY requested_at DESC,id LIMIT 50) q
  ),'[]'::jsonb),
  'total_requests',(SELECT count(*)::integer FROM public.pp_creative_freebie_requests)
 ) INTO result;
 RETURN result;
END
$fn$;

CREATE OR REPLACE FUNCTION public.pp_studio_creative_freebie_write(
 p_subject uuid,p_action text,p_product text,p_language text,p_expected jsonb,p_values jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=pg_catalog,public,pg_temp
AS $fn$
DECLARE r public.pp_creative_freebie_resources%ROWTYPE;
        source_value text; cover_value text; template_value text;
        published_value boolean; archived_value boolean;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501';
 END IF;
 IF p_action NOT IN ('create','update') OR p_product IS NULL OR p_product !~ '^[a-z0-9][a-z0-9-]{0,79}$'
    OR p_language NOT IN ('en','es') OR jsonb_typeof(p_values) IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION 'Invalid freebie request' USING ERRCODE='22023';
 END IF;
 IF p_action='create' THEN
  IF p_expected IS NOT NULL OR p_values-ARRAY['title','source_url']<>'{}'::jsonb
     OR jsonb_typeof(p_values->'title') IS DISTINCT FROM 'string'
     OR jsonb_typeof(p_values->'source_url') IS DISTINCT FROM 'string' THEN
   RAISE EXCEPTION 'Invalid create fields' USING ERRCODE='22023';
  END IF;
  source_value:=trim(p_values->>'source_url');
  IF length(trim(p_values->>'title')) NOT BETWEEN 1 AND 180 OR length(source_value) NOT BETWEEN 12 AND 2048 THEN
   RAISE EXCEPTION 'Invalid create values' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.pp_creative_freebie_resources(product,language,title,source_url,published,archived,access_verified,rights_verified)
  VALUES(p_product,p_language,trim(p_values->>'title'),source_value,false,false,false,false)
  RETURNING * INTO r;
 ELSE
  IF jsonb_typeof(p_expected) IS DISTINCT FROM 'object' OR p_expected-'updated_at'<>'{}'::jsonb
     OR jsonb_typeof(p_expected->'updated_at') IS DISTINCT FROM 'string'
     OR p_values-ARRAY['title','source_url','cover_url','description','category','email_template_id','access_verified','rights_verified','published','archived']<>'{}'::jsonb
     OR (SELECT count(*) FROM jsonb_object_keys(p_values))<>10 THEN
   RAISE EXCEPTION 'Invalid update fields' USING ERRCODE='22023';
  END IF;
  SELECT * INTO r FROM public.pp_creative_freebie_resources
   WHERE product=p_product AND language=p_language FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Freebie not found' USING ERRCODE='P0002'; END IF;
  IF r.updated_at IS DISTINCT FROM (p_expected->>'updated_at')::timestamptz THEN
   RAISE EXCEPTION 'Freebie changed; reload' USING ERRCODE='40001';
  END IF;
  IF jsonb_typeof(p_values->'title') IS DISTINCT FROM 'string'
     OR jsonb_typeof(p_values->'source_url') IS DISTINCT FROM 'string'
     OR NOT (jsonb_typeof(p_values->'cover_url')='string' OR p_values->'cover_url'='null'::jsonb)
     OR jsonb_typeof(p_values->'description') IS DISTINCT FROM 'string'
     OR jsonb_typeof(p_values->'category') IS DISTINCT FROM 'string'
     OR NOT (jsonb_typeof(p_values->'email_template_id')='string' OR p_values->'email_template_id'='null'::jsonb)
     OR jsonb_typeof(p_values->'access_verified') IS DISTINCT FROM 'boolean'
     OR jsonb_typeof(p_values->'rights_verified') IS DISTINCT FROM 'boolean'
     OR jsonb_typeof(p_values->'published') IS DISTINCT FROM 'boolean'
     OR jsonb_typeof(p_values->'archived') IS DISTINCT FROM 'boolean' THEN
   RAISE EXCEPTION 'Invalid update types' USING ERRCODE='22023';
  END IF;
  source_value:=trim(p_values->>'source_url');
  cover_value:=NULLIF(trim(p_values->>'cover_url'),'');
  template_value:=NULLIF(trim(p_values->>'email_template_id'),'');
  published_value:=(p_values->>'published')::boolean;
  archived_value:=(p_values->>'archived')::boolean;
  IF length(trim(p_values->>'title')) NOT BETWEEN 1 AND 180 OR length(source_value) NOT BETWEEN 12 AND 2048
     OR length(p_values->>'description')>2000 OR length(trim(p_values->>'category')) NOT BETWEEN 1 AND 160
     OR COALESCE(length(cover_value),0)>2048 OR COALESCE(length(template_value),0)>200
     OR (published_value AND (archived_value OR cover_value IS NULL OR template_value IS NULL
         OR NOT (p_values->>'access_verified')::boolean OR NOT (p_values->>'rights_verified')::boolean)) THEN
   RAISE EXCEPTION 'Invalid update values' USING ERRCODE='22023';
  END IF;
  UPDATE public.pp_creative_freebie_resources SET
   title=trim(p_values->>'title'),source_url=source_value,cover_url=cover_value,
   description=p_values->>'description',category=trim(p_values->>'category'),email_template_id=template_value,
   access_verified=(p_values->>'access_verified')::boolean,rights_verified=(p_values->>'rights_verified')::boolean,
   published=published_value,archived=archived_value,updated_at=clock_timestamp()
  WHERE product=p_product AND language=p_language RETURNING * INTO r;
 END IF;
 IF source_value !~ '^https://(www[.])?(canva[.]com|canva[.]link|notion[.]so)(/|$)'
    AND source_value !~ '^https://app[.]notion[.]com(/|$)'
    AND source_value !~ '^https://thelaunchera[.]notion[.]site(/|$)'
    AND source_value !~ '^https://(www[.])?thelaunchera[.]com(/|$)' THEN
  RAISE EXCEPTION 'Source host not allowed' USING ERRCODE='22023';
 END IF;
 IF cover_value IS NOT NULL
    AND cover_value !~ '^https://(www[.])?thelaunchera[.]com(/|$)'
    AND cover_value !~ '^https://raw[.]githubusercontent[.]com/thelaunchera/the-launch-era-new-website-/[0-9a-f]{40}/public/pop-and-peel/assets/[a-z0-9-]+[.]png$'
    AND cover_value !~ '^https://pop-peel-previews[.]thelaunchera[.]workers[.]dev/marketing/email/[a-f0-9]{64}[.]png$' THEN
  RAISE EXCEPTION 'Cover host not allowed' USING ERRCODE='22023';
 END IF;
 RETURN to_jsonb(r);
END
$fn$;

REVOKE ALL ON FUNCTION public.pp_studio_creative_freebies_read(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_studio_creative_freebie_write(uuid,text,text,text,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_creative_freebies_read(uuid) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_studio_creative_freebie_write(uuid,text,text,text,jsonb,jsonb) TO pp_worker;
