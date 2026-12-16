\set ON_ERROR_STOP on
-- Reuse the disposable welcome fixture database only.
CREATE SCHEMA pop_peel_private;
CREATE TABLE pop_peel_private.delivery_key(singleton boolean PRIMARY KEY,secret bytea);
INSERT INTO pop_peel_private.delivery_key VALUES(true,convert_to('fixture-only-not-a-production-key','UTF8'));
ALTER TABLE public.orders ADD COLUMN created_at timestamptz DEFAULT now();
ALTER TABLE public.shop_order_planners ADD COLUMN format text;
CREATE TABLE public.pp_planner_engine_grants(order_id uuid,edition text,version text,revoked_at timestamptz);
\ir ../docs/pop-peel/commerce-r2/20261216-everyday-email-recovery.sql
INSERT INTO public.orders(id,total_cents,status,is_test) VALUES
 ('00000000-0000-4000-8000-000000000011',799,'paid',false),
 ('00000000-0000-4000-8000-000000000012',799,'paid',true),
 ('00000000-0000-4000-8000-000000000013',799,'paid',false),
 ('00000000-0000-4000-8000-000000000014',799,'paid',false);
INSERT INTO public.shop_order_planners SELECT id,'everyday','full' FROM public.orders WHERE id::text LIKE '%00000000001_';
INSERT INTO public.pp_planner_order_versions SELECT id,'everyday','2027.1',now() FROM public.orders WHERE id::text LIKE '%00000000001_';
INSERT INTO public.shop_checkout_attempts
 SELECT o.id,'recovery-fixture@example.invalid','en',now(),CASE WHEN o.id::text LIKE '%013' THEN now() END,
 CASE WHEN o.id::text LIKE '%014' THEN repeat('0',64) ELSE encode(extensions.digest(rtrim(translate(encode(extensions.hmac(convert_to('pop-peel-make-v1:'||o.id::text,'UTF8'),k.secret,'sha256'),'base64'),'+/','-_'),'='),'sha256'),'hex') END
 FROM public.orders o CROSS JOIN pop_peel_private.delivery_key k WHERE o.id::text LIKE '%00000000001_';
DO $test$
DECLARE result jsonb; first_attempt uuid; c jsonb:='{"heading":"Recovery fixture","copy":"Your private planner","cta":"Open","reminder":"Keep private"}';
BEGIN
 IF has_function_privilege('anon','public.pp_everyday_recovery_request(text,text,text)','EXECUTE') OR has_function_privilege('authenticated','public.pp_everyday_recovery_settings_set(text,jsonb,jsonb)','EXECUTE') OR has_table_privilege('pp_worker','public.pp_everyday_recovery_attempts','SELECT') THEN RAISE EXCEPTION 'Unexpected privileges'; END IF;
 result:=public.pp_everyday_recovery_request('recovery-fixture@example.invalid',repeat('a',64),repeat('b',64));
 IF result IS NULL OR jsonb_array_length(result->'links')<>1 THEN RAISE EXCEPTION 'Expected one eligible purchase'; END IF;
 first_attempt:=(result->>'attempt_id')::uuid;
 IF NOT EXISTS(SELECT 1 FROM public.shop_checkout_attempts WHERE order_id='00000000-0000-4000-8000-000000000011' AND access_token_hash=encode(extensions.digest(result->'links'->0->>'proof','sha256'),'hex')) THEN RAISE EXCEPTION 'Original proof mismatch'; END IF;
 IF public.pp_everyday_recovery_request('recovery-fixture@example.invalid',repeat('a',64),repeat('b',64)) IS NOT NULL THEN RAISE EXCEPTION 'Cooldown missing'; END IF;
 IF public.pp_everyday_recovery_request('missing@example.invalid',repeat('c',64),repeat('b',64)) IS NOT NULL THEN RAISE EXCEPTION 'No match accepted'; END IF;
 IF NOT public.pp_everyday_recovery_mark(first_attempt,'accepted','fixture-provider-id') OR public.pp_everyday_recovery_mark(first_attempt,'failed',NULL) THEN RAISE EXCEPTION 'Invalid delivery transition'; END IF;
 INSERT INTO public.studio_settings VALUES('pp_email_visuals_everyday-recovery-en',jsonb_build_object('logo',repeat('a',64)));
 IF public.pp_everyday_recovery_settings_set('everyday-recovery-en',NULL,c) IS DISTINCT FROM c OR public.pp_email_visuals_get('everyday-recovery-en')->>'logo' IS DISTINCT FROM repeat('a',64) THEN RAISE EXCEPTION 'Copy save lost image'; END IF;
 BEGIN PERFORM public.pp_everyday_recovery_settings_set('everyday-recovery-en',NULL,c); RAISE EXCEPTION 'Conflict not detected'; EXCEPTION WHEN serialization_failure THEN NULL; END;
END $test$;
SELECT 'Everyday recovery SQL fixture PASS' AS result;
