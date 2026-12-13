BEGIN;
CREATE OR REPLACE FUNCTION public.pp_starter_ready()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','pg_temp'
AS $function$
 SELECT EXISTS (SELECT 1 FROM public.studio_settings WHERE key='pp_starter_cutover' AND value @> '{"enabled":true}'::jsonb)
$function$;
REVOKE ALL ON FUNCTION public.pp_starter_ready() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_starter_ready() TO pp_worker;
CREATE OR REPLACE FUNCTION public.pp_starter_register(p_email text, p_language text, p_consent boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare s record; owner_test boolean;
begin
 if not public.pp_starter_ready() then return jsonb_build_object('ready',false); end if;
 if p_email is null or length(p_email)>254 or p_email<>lower(trim(p_email)) or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or p_language is null or p_language not in ('es','en') or p_consent is null then return jsonb_build_object('ready',false);end if;
 perform pg_advisory_xact_lock(hashtextextended('pp-starter-rate:'||p_email,0));
 owner_test:=exists(select 1 from public.pp_freebie_test_mailboxes where email=p_email);
 if not owner_test and (select count(*) from public.pp_starter_request_limits where email=p_email and requested_at>now()-interval '24 hours')>=3 then return jsonb_build_object('ready',false,'limited',true); end if;
 if owner_test and exists(select 1 from public.pp_starter_request_limits where email=p_email and requested_at>now()-interval '30 seconds') then return jsonb_build_object('ready',false,'limited',true); end if;
 insert into public.pp_starter_request_limits(email) values(p_email);
 if not p_consent then return jsonb_build_object('ready',true,'subscription_recorded',false);end if;
 perform pg_advisory_xact_lock(hashtextextended(p_email,821003127));
 if exists(select 1 from public.shop_subscribers where lower(trim(email))=p_email and unsubscribed_at is not null) then return jsonb_build_object('ready',true,'subscription_recorded',false);end if;
 select * into s from public.shop_subscribers where lower(trim(email))=p_email order by consent_at desc,id limit 1;
 if not found then insert into public.shop_subscribers(email,language,source) values(p_email,p_language,'starter-freebie') on conflict(email) do nothing;end if;
 return jsonb_build_object('ready',true,'subscription_recorded',true);
end $function$
;
REVOKE ALL ON FUNCTION public.pp_starter_register(text,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_starter_register(text,text,boolean) TO pp_worker;
COMMIT;
