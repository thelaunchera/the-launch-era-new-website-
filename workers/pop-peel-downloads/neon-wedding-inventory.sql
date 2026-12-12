CREATE OR REPLACE FUNCTION public.pp_studio_wedding_inventory() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('key',r2_key,'bytes',source_bytes,'sha256',sha256) ORDER BY r2_key),'[]'::jsonb)
 FROM public.pop_peel_r2_objects
 WHERE status='verified' AND verified_at IS NOT NULL AND sha256 ~ '^[a-f0-9]{64}$' AND source_bytes BETWEEN 1 AND 10000000
 AND ((bucket_id='pop-peel-originals' AND object_path ~ '^catalog/wedding-party-planner-[a-z-]+\.png$' AND r2_key='originals/'||object_path)
 OR (bucket_id='pop-peel-planner-delivery' AND object_path IN ('wedding-party-planner/v1/wedding-party-planner-digital.pdf','wedding-party-planner/v1/wedding-party-planner-printable.pdf') AND r2_key='planner-delivery/'||object_path)
 OR (bucket_id='pop-peel-games' AND object_path='wedding-guest-quest/index.html' AND r2_key='games/'||object_path));
$$;
REVOKE ALL ON FUNCTION public.pp_studio_wedding_inventory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_wedding_inventory() TO pp_worker;
