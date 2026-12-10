CREATE FUNCTION public.pp_studio_notifications_mark_read(p_subject uuid,p_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE changed bigint; found_id uuid;
BEGIN
 IF NOT coalesce(public.pp_studio_neon_admin_allowed(p_subject),false) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_id IS NOT NULL THEN
 SELECT id INTO found_id FROM public.studio_notifications WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'reason','not_found'); END IF;
 END IF;
 UPDATE public.studio_notifications SET read_at=statement_timestamp() WHERE read_at IS NULL AND (p_id IS NULL OR id=p_id);
 GET DIAGNOSTICS changed=ROW_COUNT;
 RETURN jsonb_build_object('ok',true,'id',p_id,'updated',changed,'unread',(SELECT count(*) FROM public.studio_notifications WHERE read_at IS NULL));
END; $fn$;

REVOKE ALL ON FUNCTION public.pp_studio_notifications_mark_read(uuid,uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.pp_studio_notifications_mark_read(uuid,uuid) TO pp_worker;
