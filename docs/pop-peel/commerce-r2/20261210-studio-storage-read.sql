-- Reuse the existing Neon R2 ledger and historical delivery audit; no file or row copies.
CREATE OR REPLACE FUNCTION public.pp_studio_storage_read(p_subject uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO pg_catalog,public,pg_temp
AS $function$
DECLARE inventory jsonb; events jsonb; latest timestamptz; n bigint;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501';
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('bucket',s.bucket_id,'total',s.total,'verified',s.verified,'pending',s.pending,'copied',s.copied,'failed',s.failed,'verified_bytes',s.verified_bytes) ORDER BY s.bucket_id),'[]'::jsonb)
 INTO inventory FROM public.pop_peel_r2_inventory_summary() s
 WHERE s.bucket_id IN ('pop-peel-originals','pop-peel-previews','pop-peel-card-delivery','pop-peel-games','pop-peel-planner-delivery');
 SELECT count(*),max(created_at) INTO n,latest FROM public.pop_peel_asset_delivery_audit;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC,x.trace_id),'[]'::jsonb) INTO events FROM (
  SELECT created_at,consumer,asset_path,source,input_source,outcome,bytes,status_code,trace_id
  FROM public.pop_peel_asset_delivery_audit ORDER BY created_at DESC,id DESC LIMIT 30
 ) x;
 RETURN jsonb_build_object('inventory',inventory,'events',events,'event_count',n,'latest_event',latest);
END
$function$;
REVOKE ALL ON FUNCTION public.pp_studio_storage_read(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_storage_read(uuid) TO pp_worker;
