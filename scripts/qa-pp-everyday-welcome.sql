\set ON_ERROR_STOP on
-- Ephemeral CI database only. No connection to production or external services.
CREATE ROLE pp_worker NOLOGIN;
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA extensions;
CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
CREATE TABLE public.studio_settings(key text PRIMARY KEY,value jsonb);
CREATE TABLE public.orders(id uuid PRIMARY KEY,total_cents integer,status text,is_test boolean);
CREATE TABLE public.shop_checkout_attempts(order_id uuid,checkout_email text,delivery_locale text,payment_confirmed_at timestamptz,access_revoked_at timestamptz,access_token_hash text);
CREATE TABLE public.shop_order_planners(order_id uuid,edition text);
CREATE TABLE public.pp_planner_order_versions(order_id uuid,edition text,version text,created_at timestamptz);
CREATE TABLE public.order_items(id integer,order_id uuid,product_name text);
CREATE TABLE public.shop_order_assets(order_id uuid,public_id text,title text);
CREATE FUNCTION public.pp_email_visuals_get(p_template text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $f$ SELECT coalesce((SELECT value FROM public.studio_settings WHERE key='pp_email_visuals_'||p_template),'{}'::jsonb) $f$;
CREATE FUNCTION public.pp_mail_escape(t text) RETURNS text LANGUAGE sql IMMUTABLE AS $f$ SELECT replace(replace(replace(replace(t,'&','&amp;'),'<','&lt;'),'>','&gt;'),'"','&quot;') $f$;
CREATE FUNCTION public.pp_assign_purchase_bonus(uuid) RETURNS jsonb LANGUAGE sql AS $f$ SELECT NULL::jsonb $f$;
CREATE FUNCTION public.pp_render_purchase_email(text,text,text,text,text,text,text,text,text,boolean) RETURNS text LANGUAGE sql AS $f$ SELECT jsonb_build_object('from','Pop & Peel Studio <hello@thelaunchera.com>','to',jsonb_build_array($1),'html','<html><body><h1>Original receipt</h1><a href="'||$3||'">Library</a></body></html>','text','Original receipt '||$3)::text $f$;
CREATE FUNCTION public.pp_verified_order_delivery_email(p_order uuid,p_email text,p_access_token text) RETURNS TABLE(order_id uuid,checkout_email text,delivery_locale text,email_payload text) LANGUAGE sql AS $f$ SELECT NULL::uuid,NULL::text,NULL::text,NULL::text WHERE false $f$;

\ir ../docs/pop-peel/commerce-r2/20261216-everyday-versioned-welcome.sql

INSERT INTO public.studio_settings VALUES('pp_email_visuals_everyday-welcome-en',jsonb_build_object('logo',repeat('a',64)));
SET ROLE pp_worker;
SELECT public.pp_everyday_welcome_settings_set('everyday-welcome-en',NULL,'{"heading":"Fixture <welcome>","copy":"Meals & workouts","cta":"Open fixture","reminder":"Keep private"}');
RESET ROLE;
DO $test$
DECLARE c jsonb:='{"heading":"Fixture <welcome>","copy":"Meals & workouts","cta":"Open fixture","reminder":"Keep private"}'; shell text:='{"html":"<html><body><h1>Receipt</h1></body></html>","text":"Original receipt"}'; rendered jsonb;
 token text:=repeat('Q',43);
BEGIN
 IF has_function_privilege('anon','public.pp_everyday_welcome_settings_set(text,jsonb,jsonb)','EXECUTE') OR has_function_privilege('authenticated','public.pp_everyday_welcome_copy(text,text,text)','EXECUTE') THEN RAISE EXCEPTION 'Public grants'; END IF;
 IF public.pp_email_visuals_get('everyday-welcome-en')->>'logo' IS DISTINCT FROM repeat('a',64) THEN RAISE EXCEPTION 'Artwork lost'; END IF;
 BEGIN PERFORM public.pp_everyday_welcome_settings_set('everyday-welcome-en',NULL,c); RAISE EXCEPTION 'Conflict not detected'; EXCEPTION WHEN serialization_failure THEN NULL; END;
 BEGIN PERFORM public.pp_everyday_welcome_settings_set('everyday-welcome-en',c,c||'{"href":"https://example.invalid"}'::jsonb); RAISE EXCEPTION 'Link editable'; EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 rendered:=public.pp_everyday_welcome_copy(shell,NULL,'en')::jsonb;
 IF rendered->>'html' NOT LIKE '%Fixture &lt;welcome&gt;%' OR rendered->>'html' LIKE '%/planners/everyday/#%' OR rendered->>'html' NOT LIKE '%/file/'||repeat('a',64)||'.png%' THEN RAISE EXCEPTION 'Preview mismatch'; END IF;
 rendered:=public.pp_everyday_welcome_copy(shell,'https://thelaunchera.com/pop-and-peel/download/?lang=en#'||token,'en')::jsonb;
 IF rendered->>'html' NOT LIKE '%/planners/everyday/#'||token||'%' OR rendered->>'text' NOT LIKE '%Original receipt%' THEN RAISE EXCEPTION 'Delivery mismatch'; END IF;
 IF public.pp_everyday_welcome_copy(shell,NULL,'es') NOT LIKE '%Bienvenido a My Everyday%' THEN RAISE EXCEPTION 'Spanish default mismatch'; END IF;
END $test$;
INSERT INTO public.orders VALUES('00000000-0000-4000-8000-000000000001',799,'paid',false),('00000000-0000-4000-8000-000000000002',799,'paid',false);
INSERT INTO public.shop_checkout_attempts SELECT id,'fixture@example.invalid','en',now(),NULL,encode(extensions.digest(convert_to(repeat('Q',43),'UTF8'),'sha256'),'hex') FROM public.orders;
INSERT INTO public.pp_planner_order_versions SELECT id,'everyday','2027.1',CASE WHEN id='00000000-0000-4000-8000-000000000001' THEN now()-interval '1 day' ELSE now()+interval '1 second' END FROM public.orders;
DO $test$
DECLARE legacy text; welcome text;
BEGIN
 SELECT email_payload INTO legacy FROM public.pp_verified_order_delivery_email('00000000-0000-4000-8000-000000000001','fixture@example.invalid',repeat('Q',43));
 SELECT email_payload INTO welcome FROM public.pp_verified_order_delivery_email('00000000-0000-4000-8000-000000000002','fixture@example.invalid',repeat('Q',43));
 IF legacy IS NULL OR legacy LIKE '%data-everyday-welcome%' OR welcome IS NULL OR welcome NOT LIKE '%data-everyday-welcome%' THEN RAISE EXCEPTION 'Version cutover mismatch'; END IF;
 IF EXISTS(SELECT 1 FROM public.pp_verified_order_delivery_email('00000000-0000-4000-8000-000000000002','fixture@example.invalid',repeat('X',43))) THEN RAISE EXCEPTION 'Invalid proof accepted'; END IF;
END $test$;
SELECT 'Everyday welcome SQL fixture PASS' AS result;
