-- Rehearsal-only synthetic fixture. Must run in the same rolled-back transaction as both candidate DDLs.
DO $qa$
BEGIN
 BEGIN
 DECLARE oid uuid:=gen_random_uuid(); gid uuid; tok text:=replace(gen_random_uuid()::text,'-','')||'AAAAAAAAAAA'; e text; j jsonb; a record; cid uuid; expected integer;
 BEGIN
  FOR e IN SELECT unnest(ARRAY['everyday','wellness','creative','money']) LOOP
   INSERT INTO public.collections(slug,name_en,name_es) VALUES('planner-2027-'||e,'Fixture '||e,'Fixture '||e) RETURNING id INTO cid;
   FOR a IN SELECT * FROM public.pp_planner_included_artwork WHERE edition=e LOOP
    INSERT INTO public.stickers(slug,title,collection_id,storage_path,status) VALUES(a.asset_id,a.title,cid,'catalog/'||a.asset_id||'.png','draft');
    INSERT INTO public.pop_peel_r2_objects(bucket_id,object_path,r2_key,source_bytes,mime_type,sha256,status,verified_at)
    VALUES('pop-peel-originals','catalog/'||a.asset_id||'.png','originals/catalog/'||a.asset_id||'.png',a.bytes,'image/png',a.sha256,'verified',now());
   END LOOP;
  END LOOP;
  INSERT INTO public.orders(id,status,currency,total_cents,is_test) VALUES(oid,'paid','usd',799,false);
  INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash) VALUES(oid,gen_random_uuid(),799,'usd',now(),encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex'));
  INSERT INTO public.shop_order_planners(order_id,edition,format,is_gift) VALUES(oid,'everyday','full',false);
  IF public.pp_planner_included_stickers(tok,'everyday','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'No implicit grant'; END IF;
  INSERT INTO public.pp_planner_engine_grants(order_id,edition,version) VALUES(oid,'everyday','2027.1') RETURNING id INTO gid;
  j:=public.pp_planner_included_stickers(tok,'everyday','2027.1');
  IF jsonb_array_length(j->'items') IS DISTINCT FROM 30 OR (j->'items'->0) ? 'key' OR (j->'items'->0) ? 'sha256' THEN RAISE EXCEPTION 'Everyday list'; END IF;
  IF public.pp_planner_included_sticker_asset(tok,'everyday','2027.1','planner-2027-everyday-01')->>'key' IS DISTINCT FROM 'originals/catalog/planner-2027-everyday-01.png' THEN RAISE EXCEPTION 'Asset'; END IF;
  IF public.pp_planner_included_sticker_asset(tok,'everyday','2027.1','planner-2027-money-01') IS NOT NULL OR public.pp_planner_included_stickers(tok,'money','2027.1') IS NOT NULL OR public.pp_planner_included_stickers(tok,'everyday','2027.2') IS NOT NULL OR public.pp_planner_included_stickers('bad','everyday','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'Isolation'; END IF;
  UPDATE public.pop_peel_r2_objects SET status='failed' WHERE object_path='catalog/planner-2027-everyday-01.png';
  IF public.pp_planner_included_stickers(tok,'everyday','2027.1') IS NOT NULL OR public.pp_planner_included_sticker_asset(tok,'everyday','2027.1','planner-2027-everyday-01') IS NOT NULL THEN RAISE EXCEPTION 'Receipt mismatch'; END IF;
  UPDATE public.pop_peel_r2_objects SET status='verified' WHERE object_path='catalog/planner-2027-everyday-01.png';
  UPDATE public.pp_planner_engine_grants SET revoked_at=now() WHERE id=gid;
  IF public.pp_planner_included_stickers(tok,'everyday','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'Grant revoked'; END IF;
  UPDATE public.pp_planner_engine_grants SET revoked_at=NULL WHERE id=gid;
  UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
  IF public.pp_planner_included_stickers(tok,'everyday','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'Order revoked'; END IF;
  UPDATE public.shop_checkout_attempts SET access_revoked_at=NULL WHERE order_id=oid;
  UPDATE public.shop_order_planners SET format='pdf' WHERE order_id=oid;
  IF public.pp_planner_included_stickers(tok,'everyday','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'PDF only'; END IF;
  UPDATE public.shop_order_planners SET format='full' WHERE order_id=oid;
  UPDATE public.orders SET is_test=true WHERE id=oid;
  IF public.pp_planner_included_stickers(tok,'everyday','2027.1') IS NOT NULL THEN RAISE EXCEPTION 'Test order'; END IF;
  UPDATE public.orders SET is_test=false WHERE id=oid;
  FOR e,expected IN SELECT * FROM (VALUES('wellness',35),('creative',30),('money',32)) v(edition,n) LOOP
   INSERT INTO public.shop_order_planners(order_id,edition,format,is_gift) VALUES(oid,e,'full',false);
   INSERT INTO public.pp_planner_engine_grants(order_id,edition,version) VALUES(oid,e,'2027.1');
   j:=public.pp_planner_included_stickers(tok,e,'2027.1');
   IF jsonb_array_length(j->'items') IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Edition count %',e; END IF;
  END LOOP;
  -- All editions preserve exact geometry and array order. No token, URL, or bytes are persisted.
  DECLARE payload jsonb; elem jsonb; bad jsonb; second jsonb; owner_grant uuid; other_id uuid:=gen_random_uuid(); other_grant uuid; other_tok text:=replace(gen_random_uuid()::text,'-','')||'BBBBBBBBBBB'; step jsonb;
  BEGIN
   INSERT INTO public.orders(id,status,currency,total_cents,is_test) VALUES(other_id,'paid','usd',799,false);
   INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash) VALUES(other_id,gen_random_uuid(),799,'usd',now(),encode(extensions.digest(convert_to(other_tok,'UTF8'),'sha256'),'hex'));
   INSERT INTO public.shop_order_planners(order_id,edition,format,is_gift) VALUES(other_id,'everyday','full',false);
   INSERT INTO public.pp_planner_engine_grants(order_id,edition,version) VALUES(other_id,'everyday','2027.1') RETURNING id INTO other_grant;
   FOR e IN SELECT unnest(ARRAY['everyday','wellness','creative','money']) LOOP
    SELECT id INTO owner_grant FROM public.pp_planner_engine_grants WHERE order_id=oid AND edition=e;
    elem:=jsonb_build_object('id','sticker-1','kind','sticker','assetId','planner-2027-'||e||'-01','x',0.24,'y',0.79,'scale',1.25,'rotation',-45);
    second:=elem||jsonb_build_object('id','sticker-2','x',0.61,'rotation',15);
    payload:=jsonb_build_object('preferences',jsonb_build_object('theme','light','cover','linen','language','en','weekStart',1),'pages',jsonb_build_object('day:2027-01-01',jsonb_build_object('text','Notes','tasks','[]'::jsonb,'elements',jsonb_build_array(elem,second))));
    IF public.pp_planner_engine_save(tok,e,'2027.1',owner_grant,0,payload)->>'status' IS DISTINCT FROM 'saved' THEN RAISE EXCEPTION 'Save %',e; END IF;
    IF public.pp_planner_engine_read(tok,e,'2027.1')->'payload' IS DISTINCT FROM payload THEN RAISE EXCEPTION 'Readback %',e; END IF;
    IF public.pp_planner_engine_save(tok,e,'2027.1',owner_grant,0,payload)->>'status' IS DISTINCT FROM 'conflict' THEN RAISE EXCEPTION 'Revision %',e; END IF;
    FOR step IN SELECT value FROM jsonb_array_elements(jsonb_build_array(elem||jsonb_build_object('assetId','planner-2027-wedding-01'),elem||jsonb_build_object('assetId',CASE WHEN e='money' THEN 'planner-2027-everyday-01' ELSE 'planner-2027-money-01' END),elem||jsonb_build_object('assetId','https://example.invalid/private.png'),elem||jsonb_build_object('scale',4.1),elem||jsonb_build_object('rotation',181),elem||jsonb_build_object('x','0.5'),elem||jsonb_build_object('y',-0.1),elem||jsonb_build_object('kind','photo'),elem||jsonb_build_object('url','blob:fixture'),elem||jsonb_build_object('id','constructor'))) LOOP
     bad:=jsonb_set(payload,ARRAY['pages','day:2027-01-01','elements'],jsonb_build_array(step));
     IF public.pp_planner_engine_save(tok,e,'2027.1',owner_grant,1,bad)->>'status' IS DISTINCT FROM 'invalid_payload' THEN RAISE EXCEPTION 'Malformed graphics accepted %',e; END IF;
    END LOOP;
    bad:=jsonb_set(payload,ARRAY['pages','day:2027-01-01','elements'],jsonb_build_array(elem,elem));
    IF public.pp_planner_engine_save(tok,e,'2027.1',owner_grant,1,bad)->>'status' IS DISTINCT FROM 'invalid_payload' THEN RAISE EXCEPTION 'Duplicate IDs'; END IF;
    UPDATE public.pop_peel_r2_objects SET status='failed' WHERE object_path='catalog/'||(elem->>'assetId')||'.png';
    IF public.pp_planner_engine_save(tok,e,'2027.1',owner_grant,1,payload)->>'status' IS DISTINCT FROM 'invalid_payload' THEN RAISE EXCEPTION 'Unverified receipt'; END IF;
    UPDATE public.pop_peel_r2_objects SET status='verified' WHERE object_path='catalog/'||(elem->>'assetId')||'.png';
    IF public.pp_planner_engine_read(tok,e,'2027.1')->'payload' IS DISTINCT FROM payload THEN RAISE EXCEPTION 'Rejected write changed data'; END IF;
    bad:=jsonb_set(payload,ARRAY['pages','day:2027-01-01','elements'],jsonb_build_array(second,elem));
    IF public.pp_planner_engine_save(tok,e,'2027.1',owner_grant,1,bad)->>'revision' IS DISTINCT FROM '2' OR public.pp_planner_engine_read(tok,e,'2027.1')->'payload' IS DISTINCT FROM bad THEN RAISE EXCEPTION 'Layer persistence'; END IF;
    UPDATE public.pp_planner_engine_grants SET revoked_at=now() WHERE id=owner_grant;
    IF public.pp_planner_engine_save(tok,e,'2027.1',owner_grant,2,payload) IS NOT NULL OR public.pp_planner_engine_read(tok,e,'2027.1') IS NOT NULL THEN RAISE EXCEPTION 'Revoked persistence'; END IF;
    UPDATE public.pp_planner_engine_grants SET revoked_at=NULL WHERE id=owner_grant;
    IF public.pp_planner_engine_save(other_tok,e,'2027.1',owner_grant,2,payload) IS NOT NULL THEN RAISE EXCEPTION 'Cross-order write'; END IF;
   END LOOP;
   IF public.pp_planner_engine_read(other_tok,'everyday','2027.1')->'payload' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION 'Cross-order leak'; END IF;
   IF has_function_privilege('pp_worker','public.pp_planner_engine_valid_graphics(text,text,jsonb)','EXECUTE') OR has_function_privilege('anon','public.pp_planner_engine_save(text,text,text,uuid,bigint,jsonb)','EXECUTE') OR has_function_privilege('authenticated','public.pp_planner_engine_save(text,text,text,uuid,bigint,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'Graphics ACL'; END IF;
  END;
  IF has_table_privilege('pp_worker','public.pp_planner_included_artwork','SELECT') OR has_function_privilege('pp_worker','public.pp_planner_included_verified(text,text)','EXECUTE') OR NOT has_function_privilege('pp_worker','public.pp_planner_included_stickers(text,text,text)','EXECUTE') OR has_function_privilege('anon','public.pp_planner_included_stickers(text,text,text)','EXECUTE') OR has_function_privilege('authenticated','public.pp_planner_included_sticker_asset(text,text,text,text)','EXECUTE') THEN RAISE EXCEPTION 'ACL'; END IF;
  RAISE EXCEPTION USING ERRCODE='PZ051',MESSAGE='Fixture rollback';
 END;
 EXCEPTION WHEN SQLSTATE 'PZ051' THEN NULL;
 END;
END $qa$;
