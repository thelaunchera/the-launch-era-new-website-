BEGIN;
CREATE OR REPLACE FUNCTION public.pp_inquiry_public_register(p_name text,p_email text,p_topic text,p_message text,p_reference text,p_lang text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $fn$
DECLARE v_subject text; v_id uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.studio_settings WHERE key='pp_contact_cutover' AND value @> '{"enabled":true}'::jsonb) THEN RETURN jsonb_build_object('ok',false,'error','unavailable'); END IF;
 IF p_name IS NULL OR length(p_name) NOT BETWEEN 2 AND 100 OR p_email IS NULL OR length(p_email)>254 OR p_email<>lower(btrim(p_email)) OR p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' OR p_message IS NULL OR length(p_message) NOT BETWEEN 10 AND 3000 OR p_reference IS NULL OR length(p_reference)>100 OR p_lang IS NULL OR p_lang NOT IN ('en','es') THEN RETURN jsonb_build_object('ok',false,'error','invalid'); END IF;
 v_subject:=CASE p_topic WHEN 'general' THEN 'General / Consulta general' WHEN 'order' THEN 'Order support / Ayuda con pedido' WHEN 'download' THEN 'Download help / Ayuda de descarga' WHEN 'license' THEN 'License / Licencia' WHEN 'custom' THEN 'Custom design / Diseño personalizado' WHEN 'other' THEN 'Other / Otro' END;
 IF v_subject IS NULL THEN RETURN jsonb_build_object('ok',false,'error','invalid'); END IF;
 v_subject:=v_subject||' · '||upper(p_lang)||CASE WHEN p_reference<>'' THEN ' · '||p_reference ELSE '' END;
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-contact-global',0));
 IF EXISTS(SELECT 1 FROM public.inquiries WHERE email=p_email AND name=p_name AND subject=v_subject AND message=p_message AND source='website' AND created_at>now()-interval '10 minutes') THEN RETURN jsonb_build_object('ok',true); END IF;
 IF (SELECT count(*) FROM public.inquiries WHERE source='website' AND created_at>now()-interval '1 minute')>=30 OR (SELECT count(*) FROM public.inquiries WHERE lower(email)=p_email AND created_at>now()-interval '1 hour')>=5 THEN RETURN jsonb_build_object('ok',false,'error','rate_limit'); END IF;
 INSERT INTO public.inquiries(name,email,subject,message,status,source,language,ack_status) VALUES(p_name,p_email,v_subject,p_message,'new','website',p_lang,'pending') RETURNING id INTO v_id;
 RETURN jsonb_build_object('ok',v_id IS NOT NULL,'new_id',v_id);
END $fn$;
REVOKE ALL ON FUNCTION public.pp_inquiry_public_register(text,text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_inquiry_public_register(text,text,text,text,text,text) TO pp_worker;

-- Only newly registered website inquiries, under a separate opt-in operational gate.
CREATE FUNCTION public.pp_inquiry_ack_claim(p_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $fn$
DECLARE v public.inquiries%ROWTYPE;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.studio_settings WHERE key='pp_contact_ack_cutover' AND value @> '{"enabled":true}'::jsonb) THEN RETURN NULL; END IF;
 UPDATE public.inquiries SET ack_status='sending',ack_attempt_at=clock_timestamp() WHERE id=p_id AND source='website' AND ack_status='pending' AND ack_attempt_at IS NULL AND created_at>clock_timestamp()-interval '2 minutes' RETURNING * INTO v;
 IF NOT FOUND THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('email',v.email,'name',v.name,'language',v.language);
END $fn$;
CREATE FUNCTION public.pp_inquiry_ack_finish(p_id uuid,p_state text,p_provider text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog,pg_temp AS $fn$
BEGIN
 IF p_state IS NULL OR p_state NOT IN ('accepted','unknown','rejected') OR (p_state='accepted' AND (p_provider IS NULL OR p_provider !~ '^[A-Za-z0-9_-]{8,128}$')) OR (p_state<>'accepted' AND p_provider IS NOT NULL) THEN RETURN false; END IF;
 UPDATE public.inquiries SET ack_status=p_state,ack_provider_id=p_provider,ack_sent_at=CASE WHEN p_state='accepted' THEN clock_timestamp() ELSE NULL END WHERE id=p_id AND source='website' AND ack_status='sending';
 RETURN FOUND;
END $fn$;
REVOKE ALL ON FUNCTION public.pp_inquiry_ack_claim(uuid),public.pp_inquiry_ack_finish(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_inquiry_ack_claim(uuid),public.pp_inquiry_ack_finish(uuid,text,text) TO pp_worker;
COMMIT;
