-- Applied to Pop & Peel production as migration 20261205023145.
CREATE OR REPLACE FUNCTION public.shop_planner_delivery_ready()
RETURNS boolean LANGUAGE sql STABLE SET search_path TO 'public','pg_temp'
AS $function$
select exists(select 1 from public.studio_settings where key='pop_peel_planner_checkout_ready' and value='true'::jsonb)
and not exists(
 select 1 from unnest(array['everyday','wellness','creative','money']) e
 cross join (values ('v2/','_planner_en.pdf','application/pdf'),('v2/','_planner_es.pdf','application/pdf'),('v1/','_stickers_en.png','image/png'),('v1/','_stickers_es.png','image/png')) as f(prefix,suffix,mime)
 where not exists(select 1 from public.pop_peel_r2_objects o where o.bucket_id='pop-peel-planner-delivery' and o.object_path=f.prefix||e||f.suffix and o.r2_key='planner-delivery/'||o.object_path and o.mime_type=f.mime and o.source_bytes>100 and o.status='verified' and o.verified_at is not null and o.sha256 ~ '^[0-9a-fA-F]{64}$')
); $function$;
