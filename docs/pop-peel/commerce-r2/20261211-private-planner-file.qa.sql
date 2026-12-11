-- Isolated rehearsal only; synthetic order is always rolled back.
DO $qa$
DECLARE oid uuid:=gen_random_uuid(); tok text:=repeat('P',43); got jsonb;
BEGIN
 BEGIN
 INSERT INTO public.orders(id,status,currency,total_cents,is_test) VALUES(oid,'paid','usd',799,false);
 INSERT INTO public.shop_checkout_attempts(order_id,checkout_request_id,expected_total_cents,currency,payment_confirmed_at,access_token_hash)
 VALUES(oid,gen_random_uuid(),799,'usd',now(),encode(extensions.digest(convert_to(tok,'UTF8'),'sha256'),'hex'));
 INSERT INTO public.shop_order_planners(order_id,edition,format,is_gift) VALUES(oid,'everyday','pdf',false);
 got:=public.pp_private_planner_file(tok,'everyday_planner_en.pdf');
 IF got->>'key' IS DISTINCT FROM 'planner-delivery/v2/everyday_planner_en.pdf' OR got->>'mime' IS DISTINCT FROM 'application/pdf' THEN RAISE EXCEPTION 'PDF entitlement failed'; END IF;
 IF public.pp_private_planner_file(tok,'everyday_planner_es.pdf') IS NULL OR
    public.pp_private_planner_file(tok,'everyday_stickers_en.png') IS NOT NULL OR
    public.pp_private_planner_file(tok,'creative_planner_en.pdf') IS NOT NULL OR
    public.pp_private_planner_file(tok,'everyday_planner_en.png') IS NOT NULL OR
    public.pp_private_planner_file(tok,'wedding-party-planner-digital.pdf') IS NOT NULL THEN RAISE EXCEPTION 'PDF isolation failed'; END IF;
 UPDATE public.shop_order_planners SET format='full' WHERE order_id=oid;
 got:=public.pp_private_planner_file(tok,'everyday_stickers_es.png');
 IF got->>'key' IS DISTINCT FROM 'planner-delivery/v1/everyday_stickers_es.png' OR got->>'mime' IS DISTINCT FROM 'image/png' THEN RAISE EXCEPTION 'Full entitlement failed'; END IF;
 INSERT INTO public.shop_order_planners(order_id,edition,format,is_gift) VALUES(oid,'wedding-party-planner','pdf',true);
 IF public.pp_private_planner_file(tok,'wedding-party-planner-digital.pdf') IS NULL OR public.pp_private_planner_file(tok,'wedding-party-planner-printable.pdf') IS NULL THEN RAISE EXCEPTION 'Wedding entitlement failed'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=now() WHERE order_id=oid;
 IF public.pp_private_planner_file(tok,'everyday_planner_en.pdf') IS NOT NULL THEN RAISE EXCEPTION 'Revoked token accepted'; END IF;
 UPDATE public.shop_checkout_attempts SET access_revoked_at=NULL WHERE order_id=oid;
 UPDATE public.orders SET is_test=true WHERE id=oid;
 IF public.pp_private_planner_file(tok,'everyday_planner_en.pdf') IS NOT NULL THEN RAISE EXCEPTION 'Test order accepted'; END IF;
 UPDATE public.orders SET is_test=false,status='pending' WHERE id=oid;
 IF public.pp_private_planner_file(tok,'everyday_planner_en.pdf') IS NOT NULL THEN RAISE EXCEPTION 'Pending order accepted'; END IF;
 RAISE EXCEPTION USING ERRCODE='PZ001',MESSAGE='Fixture verified; rollback';
 EXCEPTION WHEN SQLSTATE 'PZ001' THEN NULL;
 END;
 IF EXISTS(SELECT 1 FROM public.orders WHERE id=oid) THEN RAISE EXCEPTION 'Fixture persisted'; END IF;
END;
$qa$;
