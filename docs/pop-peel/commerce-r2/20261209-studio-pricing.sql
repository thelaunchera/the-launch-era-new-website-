BEGIN;
CREATE OR REPLACE FUNCTION public.pp_studio_neon_admin_allowed(p_subject uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $fn$
 SELECT count(*)=1 FROM neon_auth."user" n JOIN auth.users u ON lower(btrim(n.email))=lower(btrim(u.email)) JOIN public.studio_admins a ON a.user_id=u.id WHERE n.id=p_subject AND n."emailVerified" IS TRUE AND n.banned IS NOT TRUE AND u.email_confirmed_at IS NOT NULL AND u.deleted_at IS NULL AND (u.banned_until IS NULL OR u.banned_until<=now()) AND u.is_anonymous=false
$fn$;
CREATE OR REPLACE FUNCTION public.pp_studio_price_list(p_subject uuid,p_kind text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO pg_catalog AS $fn$
BEGIN
 IF NOT public.pp_studio_neon_admin_allowed(p_subject) THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
 IF p_kind='size' THEN RETURN (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY size),'[]'::jsonb) FROM public.shop_size_prices t);
 ELSIF p_kind='pack' THEN RETURN (SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY slug),'[]'::jsonb) FROM public.shop_packs t);
 ELSE RAISE EXCEPTION 'invalid kind'; END IF;
END $fn$;
CREATE OR REPLACE FUNCTION public.pp_studio_price_update(p_subject uuid,p_kind text,p_key text,p_previous integer,p_price integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO pg_catalog AS $fn$
DECLARE result jsonb;
BEGIN
 IF NOT public.pp_studio_neon_admin_allowed(p_subject) THEN RAISE EXCEPTION 'not authorized' USING ERRCODE='42501'; END IF;
 IF p_previous IS NULL OR p_price IS NULL OR p_price<89 OR p_price>100000 THEN RAISE EXCEPTION 'invalid price'; END IF;
 IF p_kind='size' AND p_key ~ '^[1-9][0-9]{0,5}$' THEN
 UPDATE public.shop_size_prices t SET price_cents=p_price WHERE size=p_key::integer AND price_cents=p_previous RETURNING to_jsonb(t) INTO result;
 ELSIF p_kind='pack' AND p_key ~ '^[a-z0-9][a-z0-9_-]{0,159}$' THEN
 UPDATE public.shop_packs t SET price_cents=p_price WHERE slug=p_key AND price_cents=p_previous RETURNING to_jsonb(t) INTO result;
 ELSE RAISE EXCEPTION 'invalid key'; END IF;
 RETURN result;
END $fn$;
REVOKE ALL ON FUNCTION public.pp_studio_neon_admin_allowed(uuid),public.pp_studio_price_list(uuid,text),public.pp_studio_price_update(uuid,text,text,integer,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_neon_admin_allowed(uuid),public.pp_studio_price_list(uuid,text),public.pp_studio_price_update(uuid,text,text,integer,integer) TO pp_worker;
COMMIT;
