BEGIN;
CREATE FUNCTION public.pp_gift_verified_identity(p_subject uuid) RETURNS TABLE(id uuid,email text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$ SELECT u.id,u.email FROM neon_auth."user" u WHERE u.id=p_subject AND u."emailVerified" IS TRUE AND u.email IS NOT NULL $$;
REVOKE ALL ON FUNCTION public.pp_gift_verified_identity(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_gift_verified_identity(uuid) TO pp_worker;
COMMIT;
