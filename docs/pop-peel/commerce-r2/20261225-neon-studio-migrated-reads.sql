CREATE OR REPLACE FUNCTION public.pp_studio_migrated_read(p_subject uuid, p_kind text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE result jsonb;
BEGIN
IF public.pp_studio_neon_admin_allowed(p_subject) IS DISTINCT FROM true THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE='42501'; END IF;
CASE p_kind
WHEN 'metricool_approvals' THEN SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) INTO result FROM (SELECT source_url,status,notion_sync_status,metricool_post_id,notion_sync_error FROM public.pp_metricool_approval_queue WHERE brand_key='pop_and_peel' LIMIT 10000) t;
WHEN 'metricool_posts' THEN SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.scheduled_at),'[]'::jsonb) INTO result FROM (SELECT * FROM public.pp_metricool_post_snapshot WHERE brand_key='pop_and_peel' ORDER BY scheduled_at LIMIT 10000) t;
WHEN 'analytics_events' THEN SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC),'[]'::jsonb) INTO result FROM (SELECT event_name,session_id,visitor_id,traffic_class,order_id,event_value_cents,page_path,referrer_host,utm_source,utm_medium,utm_campaign,device_category,entity_type,entity_id,created_at FROM public.pp_analytics_events WHERE is_archived=false AND created_at>=now()-interval '30 days' ORDER BY created_at DESC LIMIT 10000) t;
WHEN 'analytics_archive' THEN SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.day DESC),'[]'::jsonb) INTO result FROM (SELECT day,page_views,sessions,product_views,add_to_cart,checkouts,freebies FROM public.pp_analytics_daily_archive ORDER BY day DESC LIMIT 3650) t;
WHEN 'analytics_excluded' THEN SELECT coalesce(jsonb_agg(jsonb_build_object('visitor_id',visitor_id)),'[]'::jsonb) INTO result FROM public.analytics_excluded_devices;
WHEN 'instagram_snapshot' THEN SELECT to_jsonb(t) INTO result FROM (SELECT account,period_start,period_end,synced_at,metrics FROM public.pp_instagram_snapshot WHERE account='popandpeelstudio' ORDER BY synced_at DESC LIMIT 1) t;
WHEN 'email_snapshot' THEN SELECT to_jsonb(t) INTO result FROM (SELECT synced_at,metrics FROM public.email_analytics_snapshot WHERE id=1 LIMIT 1) t;
WHEN 'historical_products' THEN SELECT coalesce(jsonb_agg(to_jsonb(p)||jsonb_build_object('product_stickers',(SELECT coalesce(jsonb_agg(jsonb_build_object('sticker_id',s.sticker_id)),'[]'::jsonb) FROM public.product_stickers s WHERE s.product_id=p.id)) ORDER BY p.created_at DESC),'[]'::jsonb) INTO result FROM public.products p;
WHEN 'inquiry_counts' THEN SELECT jsonb_build_array(jsonb_build_object('new',count(*) FILTER (WHERE status='new'),'total',count(*))) INTO result FROM public.inquiries;
WHEN 'size_prices' THEN SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.size),'[]'::jsonb) INTO result FROM public.shop_size_prices t;
ELSE RAISE EXCEPTION 'Invalid kind' USING ERRCODE='22023';
END CASE; RETURN result; END $function$
;
REVOKE ALL ON FUNCTION public.pp_studio_migrated_read(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_migrated_read(uuid,text) TO pp_worker;
