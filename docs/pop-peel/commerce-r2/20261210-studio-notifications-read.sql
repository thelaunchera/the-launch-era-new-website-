CREATE OR REPLACE FUNCTION public.pp_studio_notifications_read(p_subject uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $fn$
BEGIN
 IF NOT coalesce(public.pp_studio_neon_admin_allowed(p_subject),false) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('unread',(SELECT count(*) FROM public.studio_notifications WHERE read_at IS NULL),'rows',(SELECT coalesce(jsonb_agg(to_jsonb(n) ORDER BY n.created_at DESC,n.id DESC),'[]'::jsonb) FROM (SELECT id,event_type,title,message,customer_email,amount_cents,currency,email_status,created_at,read_at FROM public.studio_notifications ORDER BY created_at DESC,id DESC LIMIT 100) n));
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_studio_notifications_read(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_notifications_read(uuid) TO pp_worker;
