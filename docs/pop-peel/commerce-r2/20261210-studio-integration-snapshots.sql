-- Port the aggregate-only contract from D1 preview PR #1029 to the existing production Neon tables.
CREATE OR REPLACE FUNCTION public.pp_studio_integration_snapshots(p_subject uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
 ig jsonb; mail jsonb; approvals jsonb; posts jsonb; result jsonb;
 unavailable CONSTANT jsonb := '{"data":null,"error":true}'::jsonb;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN
  RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501';
 END IF;
 BEGIN
  SELECT jsonb_build_object('account',s.account,'synced_at',s.synced_at) INTO result
  FROM public.pp_instagram_snapshot s WHERE s.account='popandpeelstudio'
  ORDER BY s.synced_at DESC NULLS LAST LIMIT 1;
  ig := jsonb_build_object('data',result,'error',false);
 EXCEPTION WHEN OTHERS THEN ig := unavailable;
 END;
 BEGIN
  SELECT jsonb_build_object('synced_at',s.synced_at) INTO result
  FROM public.email_analytics_snapshot s WHERE s.id=1 LIMIT 1;
  mail := jsonb_build_object('data',result,'error',false);
 EXCEPTION WHEN OTHERS THEN mail := unavailable;
 END;
 BEGIN
  SELECT jsonb_build_object('total',count(*)::integer,'queued',count(*) FILTER (WHERE notion_sync_status='queued')::integer) INTO result
  FROM public.pp_metricool_approval_queue WHERE brand_key='pop_and_peel';
  approvals := jsonb_build_object('data',result,'error',false);
 EXCEPTION WHEN OTHERS THEN approvals := unavailable;
 END;
 BEGIN
  SELECT jsonb_build_object('total',count(*)::integer,'scheduled',count(*) FILTER (WHERE status='Scheduled')::integer,'published',count(*) FILTER (WHERE status='Published')::integer,'synced_at',max(synced_at)) INTO result
  FROM public.pp_metricool_post_snapshot WHERE brand_key='pop_and_peel';
  posts := jsonb_build_object('data',result,'error',false);
 EXCEPTION WHEN OTHERS THEN posts := unavailable;
 END;
 RETURN jsonb_build_object('instagram',ig,'resend',mail,'approvals',approvals,'posts',posts);
END
$function$;
REVOKE ALL ON FUNCTION public.pp_studio_integration_snapshots(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_integration_snapshots(uuid) TO pp_worker;
