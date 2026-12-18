-- Verify marketing email ownership separately from any private freebie/download capability.
-- Run against existing Pop & Peel Neon Production before publishing the Worker route.
CREATE OR REPLACE FUNCTION public.pp_marketing_token(p_id uuid, p_scope text)
 RETURNS text LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
 select p_id::text||'.'||rtrim(translate(encode(extensions.hmac(convert_to('pop-peel-email-v1:'||p_scope||':'||p_id::text,'UTF8'),convert_to(c.signing_secret,'UTF8'),'sha256'),'base64'),'+/','-_'),'=')
 from public.shop_email_worker_config c where c.id and length(c.signing_secret)>=32
 and p_scope in ('access','unsubscribe','verify')
 and exists(select 1 from public.shop_subscribers where id=p_id)
$function$;

CREATE OR REPLACE FUNCTION public.pp_subscriber_verify(p_token text)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare v_id uuid; v_expected text; s record;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[A-Za-z0-9_-]{43}$' then return false;end if;
 v_id:=split_part(p_token,'.',1)::uuid;
 v_expected:=public.pp_marketing_token(v_id,'verify');
 if v_expected is null or extensions.digest(v_expected,'sha256')<>extensions.digest(p_token,'sha256') then return false;end if;
 select * into s from public.shop_subscribers
 where id=v_id and source in ('creative-freebie','buyer-opt-in') for update;
 if not found or s.unsubscribed_at is not null then return false;end if;
 if exists(select 1 from public.shop_subscribers z where lower(btrim(z.email))=lower(btrim(s.email)) and z.unsubscribed_at is not null) then return false;end if;
 if s.email_verified_at is not null then return true;end if;
 update public.shop_subscribers set email_verified_at=now() where id=v_id and email_verified_at is null;
 return true;
end $function$;
REVOKE ALL ON FUNCTION public.pp_subscriber_verify(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_subscriber_verify(text) TO pp_worker;
