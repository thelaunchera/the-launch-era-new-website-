BEGIN;
CREATE FUNCTION public.pp_inquiry_admin_list(p_actor uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,public,pg_temp AS $$
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_actor) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 RETURN (SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC),'[]'::jsonb) FROM (SELECT id,name,email,subject,message,status,created_at,source,language,ack_status,follow_up_at,last_response_at FROM public.inquiries ORDER BY created_at DESC LIMIT 1000) x);
END $$;
CREATE FUNCTION public.pp_inquiry_admin_state(p_actor uuid,p_id uuid,p_action text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,public,pg_temp AS $$
DECLARE v public.inquiries%ROWTYPE;
BEGIN
 IF public.pp_studio_neon_admin_allowed(p_actor) IS DISTINCT FROM true THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action='read' THEN UPDATE public.inquiries SET status='read' WHERE id=p_id AND status='new' RETURNING * INTO v;
 ELSIF p_action='follow_up' THEN UPDATE public.inquiries SET follow_up_at=COALESCE(follow_up_at,clock_timestamp()) WHERE id=p_id AND status<>'closed' RETURNING * INTO v;
 ELSIF p_action='archive' THEN UPDATE public.inquiries SET status='closed' WHERE id=p_id RETURNING * INTO v;
 ELSE RAISE EXCEPTION 'invalid action' USING ERRCODE='22023'; END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'unavailable' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('ok',true,'status',v.status,'follow_up_at',v.follow_up_at);
END $$;
REVOKE ALL ON FUNCTION public.pp_inquiry_admin_list(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pp_inquiry_admin_state(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_inquiry_admin_list(uuid) TO pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_inquiry_admin_state(uuid,uuid,text) TO pp_worker;
COMMIT;
