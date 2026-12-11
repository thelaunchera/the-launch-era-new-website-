-- Rehearsal only after installing candidate; synthetic fixture always rolls back.
DO $qa$
BEGIN
 BEGIN
 DECLARE oid uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid(); gid uuid; other_gid uuid; tok text:=repeat('Q',43); other_tok text:=repeat('R',43); got jsonb; payload jsonb:='{"preferences":{"theme":"dark","cover":"gingham","language":"es","weekStart":1},"pages":{"day:2027-01-15":{"text":"Fixture","tasks":[{"id":"task-1","text":"Test","done":true}],"elements":[]},"week:2026-12-28":{"text":"","tasks":[],"elements":[]}}}'::jsonb; bad jsonb;
BEGIN
 INSERT INTO public.orders(id,status,currency,total_cents,is_test) VALUES(oid,'paid','usd',799,false),(other_id,'paid','usd',799,false);
 INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash)
 VALUES(oid,gen_random_uuid(),799,'usd',now(),encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex')),
 (other_id,gen_random_uuid(),799,'usd',now(),encode(extensions.digest(convert_to(other_tok,'UTF8'),'sha256'),'hex'));
 INSERT INTO public.shop_order_planners(order_id,edition,format,is_gift) VALUES(oid,'everyday','full',false),(other_id,'everyday','full',false);
 IF public.pp_planner_engine_read(tok,'everyday','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'Automatic legacy grant'; END IF;
 INSERT INTO public.pp_planner_engine_grants(order_id,edition,version) VALUES(oid,'everyday','2027.1') RETURNING id INTO gid;
 INSERT INTO public.pp_planner_engine_grants(order_id,edition,version) VALUES(other_id,'everyday','2027.1') RETURNING id INTO other_gid;
 got:=public.pp_planner_engine_read(tok,'everyday','2027.1');
 IF got->>'instance_id' IS DISTINCT FROM gid::text OR got->>'revision' IS DISTINCT FROM '0' OR got->'payload' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'Initial state'; END IF;
 IF public.pp_planner_engine_read(tok,'money','2027.1') IS NOT NULL OR public.pp_planner_engine_read(tok,'everyday','2027.2') IS NOT NULL OR public.pp_planner_engine_read('bad','everyday','2027.1') IS NOT NULL OR public.pp_planner_engine_read(tok,'wedding','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'Scope isolation'; END IF;
 IF public.pp_planner_engine_save(other_tok,'everyday','2027.1',gid,0,payload) IS NOT NULL THEN RAISE EXCEPTION 'Cross-order write'; END IF;
 got:=public.pp_planner_engine_save(tok,'everyday','2027.1',gid,0,payload);
 IF got->>'status' IS DISTINCT FROM 'saved' OR got->>'revision' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Initial save'; END IF;
 got:=public.pp_planner_engine_save(tok,'everyday','2027.1',gid,0,payload);
 IF got->>'status' IS DISTINCT FROM 'conflict' OR got->>'revision' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Stale write'; END IF;
 got:=public.pp_planner_engine_read(tok,'everyday','2027.1');
 IF got->'payload' IS DISTINCT FROM payload OR got->>'revision' IS DISTINCT FROM '1' THEN RAISE EXCEPTION 'Readback'; END IF;
 IF public.pp_planner_engine_read(other_tok,'everyday','2027.1')->'payload' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'Cross-order read'; END IF;
 bad:=jsonb_set(payload,ARRAY['pages','day:2027-01-15','elements'],'[{"assetId":"not-yet-authorized"}]'::jsonb);
 IF public.pp_planner_engine_save(tok,'everyday','2027.1',gid,1,bad)->>'status' IS DISTINCT FROM 'invalid_payload' THEN RAISE EXCEPTION 'Unverified asset'; END IF;
 bad:=jsonb_set(payload,ARRAY['pages'],jsonb_build_object('day:2027-02-29',payload->'pages'->'day:2027-01-15'));
 IF public.pp_planner_engine_valid_payload(bad) THEN RAISE EXCEPTION 'Invalid date'; END IF;
 bad:=jsonb_set(payload,ARRAY['pages','day:2027-01-15','tasks'],'[{"id":"x","text":"a","done":false},{"id":"x","text":"b","done":true}]'::jsonb);
 IF public.pp_planner_engine_valid_payload(bad) OR public.pp_planner_engine_valid_payload(NULL) THEN RAISE EXCEPTION 'Malformed payload'; END IF;
 got:=public.pp_planner_engine_save(tok,'everyday','2027.1',gid,1,payload);
 IF got->>'revision' IS DISTINCT FROM '2' THEN RAISE EXCEPTION 'Second save'; END IF;
 UPDATE public.shop_order_planners SET format='pdf' WHERE order_id=oid;
 IF public.pp_planner_engine_read(tok,'everyday','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'PDF only'; END IF;
 UPDATE public.shop_order_planners SET format='full' WHERE order_id=oid;
 UPDATE public.pp_planner_engine_grants SET revoked_at=now() WHERE id=gid;
 IF public.pp_planner_engine_read(tok,'everyday','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'Grant revocation'; END IF;
 UPDATE public.pp_planner_engine_grants SET revoked_at=NULL WHERE id=gid;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
 IF public.pp_planner_engine_save(tok,'everyday','2027.1',gid,2,payload) IS NOT NULL THEN RAISE EXCEPTION 'Order revocation'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=NULL WHERE order_id=oid;
 UPDATE public.orders SET is_test=true WHERE id=oid;
 IF public.pp_planner_engine_read(tok,'everyday','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'Test order'; END IF;
 UPDATE public.orders SET is_test=false,status='pending' WHERE id=oid;
 IF public.pp_planner_engine_read(tok,'everyday','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'Pending order'; END IF;
 IF NOT has_function_privilege('pp_worker','public.pp_planner_engine_read(text,text,text)','EXECUTE')
 OR NOT has_function_privilege('pp_worker','public.pp_planner_engine_save(text,text,text,uuid,bigint,jsonb)','EXECUTE')
 OR has_function_privilege('pp_worker','public.pp_planner_engine_authorized_grant(text,text,text)','EXECUTE')
 OR has_table_privilege('pp_worker','public.pp_planner_engine_grants','SELECT')
 OR has_table_privilege('pp_worker','public.pp_planner_engine_instances','SELECT')
 OR has_table_privilege('pp_worker','public.pp_planner_engine_instances','UPDATE') THEN RAISE EXCEPTION 'Worker ACL'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc f JOIN pg_namespace n ON n.oid=f.pronamespace CROSS JOIN LATERAL aclexplode(coalesce(f.proacl,acldefault('f',f.proowner))) a WHERE n.nspname='public' AND f.proname LIKE 'pp_planner_engine_%' AND a.grantee=0 AND a.privilege_type='EXECUTE') THEN RAISE EXCEPTION 'PUBLIC execute'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ003', MESSAGE='Verified rollback';
END
; EXCEPTION WHEN SQLSTATE 'PZ003' THEN NULL; END;
END;
$qa$;
