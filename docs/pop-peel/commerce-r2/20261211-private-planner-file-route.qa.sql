-- Rehearsal only; synthetic purchase is rolled back.
DO $qa$
DECLARE oid uuid:=gen_random_uuid(); tok text:=repeat('Y',43); unknown_tok text:=repeat('X',43); got jsonb;
BEGIN
 IF public.pp_private_planner_file_route('bad','everyday_planner_en.pdf')->>'route' IS DISTINCT FROM 'denied' OR
 public.pp_private_planner_file_route(unknown_tok,'../bad.pdf')->>'route' IS DISTINCT FROM 'denied' OR
 public.pp_private_planner_file_route(unknown_tok,'everyday_planner_en.pdf')->>'route' IS DISTINCT FROM 'legacy'
 THEN RAISE EXCEPTION 'Legacy classification failed'; END IF;
 BEGIN
 INSERT INTO public.orders(id,status,currency,total_cents,is_test) VALUES(oid,'paid','usd',799,false);
 INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash)
 VALUES(oid,gen_random_uuid(),799,'usd',now(),encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex'));
 INSERT INTO public.shop_order_planners(order_id,edition,format,is_gift) VALUES(oid,'everyday','pdf',false);
 got:=public.pp_private_planner_file_route(tok,'everyday_planner_en.pdf');
 IF got->>'route' IS DISTINCT FROM 'worker' OR got#>>'{asset,mime}' IS DISTINCT FROM 'application/pdf' THEN RAISE EXCEPTION 'Paid route failed'; END IF;
 IF public.pp_private_planner_file_route(tok,'creative_planner_en.pdf')->>'route' IS DISTINCT FROM 'denied' OR public.pp_private_planner_file_route(tok,'everyday_stickers_en.png')->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Unowned asset fallback'; END IF;
 UPDATE public.shop_order_planners SET format='full' WHERE order_id=oid;
 IF public.pp_private_planner_file_route(tok,'everyday_stickers_es.png')->>'route' IS DISTINCT FROM 'worker' THEN RAISE EXCEPTION 'Full route failed'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
 IF public.pp_private_planner_file_route(tok,'everyday_planner_en.pdf')->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Revoked fallback'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=NULL WHERE order_id=oid;
 UPDATE public.orders SET is_test=true WHERE id=oid;
 IF public.pp_private_planner_file_route(tok,'everyday_planner_en.pdf')->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Test fallback'; END IF;
 UPDATE public.orders SET is_test=false,status='pending' WHERE id=oid;
 IF public.pp_private_planner_file_route(tok,'everyday_planner_en.pdf')->>'route' IS DISTINCT FROM 'denied' THEN RAISE EXCEPTION 'Pending fallback'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='Fixture verified; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.orders WHERE id=oid) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;