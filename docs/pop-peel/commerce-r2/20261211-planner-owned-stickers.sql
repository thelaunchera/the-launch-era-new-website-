-- Candidate extension; install only after the 2027 grant foundation and review.
-- The caller must prove BOTH the planner grant and the source purchase.
-- No e-mail matching, automatic account discovery, new entitlement, or stored bearer tokens.
BEGIN;
CREATE FUNCTION public.pp_planner_sticker_source_order(p_planner_token text,p_edition text,p_version text,p_source_token text)
RETURNS uuid LANGUAGE plpgsql VOLATILE SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE v_grant uuid; v_order uuid; v_customer uuid; v_source uuid;
BEGIN
 v_grant:=public.pp_planner_engine_authorized_grant(p_planner_token,p_edition,p_version);
 IF v_grant IS NULL OR p_source_token IS NULL OR p_source_token !~ '^[A-Za-z0-9_-]{43}$' THEN RETURN NULL; END IF;
 SELECT g.order_id,o.customer_id INTO v_order,v_customer FROM public.pp_planner_engine_grants g JOIN public.orders o ON o.id=g.order_id WHERE g.id=v_grant;
 SELECT o.id INTO v_source FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
 WHERE a.access_token_hash=encode(extensions.digest(convert_to(p_source_token,'UTF8'),'sha256'),'hex')
 AND a.access_revoked_at IS NULL AND a.payment_confirmed_at IS NOT NULL
 AND o.is_test=false AND o.status IN ('paid','fulfilled')
 AND (o.id=v_order OR (v_customer IS NOT NULL AND o.customer_id=v_customer))
 FOR SHARE OF o,a;
 RETURN v_source;
END $fn$;

CREATE FUNCTION public.pp_planner_owned_stickers(p_planner_token text,p_edition text,p_version text,p_source_token text,p_after text,p_limit integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE v_order uuid; v_library jsonb; v_items jsonb;
BEGIN
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 50 OR p_after IS NULL OR length(p_after)>200 THEN RETURN NULL; END IF;
 v_order:=public.pp_planner_sticker_source_order(p_planner_token,p_edition,p_version,p_source_token);
 IF v_order IS NULL THEN RETURN NULL; END IF;
 v_library:=public.pp_private_order_sticker_library(p_source_token);
 IF v_library IS NULL OR jsonb_typeof(v_library->'stickers') IS DISTINCT FROM 'array'
 OR jsonb_array_length(v_library->'stickers') IS DISTINCT FROM (v_library->>'sticker_count')::integer THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.item->>'id','title',left(x.item->>'title',250)) ORDER BY x.item->>'id' COLLATE "C"),'[]'::jsonb)
 INTO v_items FROM (
  SELECT item FROM jsonb_array_elements(v_library->'stickers') AS e(item)
  WHERE item->>'id' COLLATE "C">p_after COLLATE "C" AND item->>'id' ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,199}$'
  ORDER BY item->>'id' COLLATE "C" LIMIT p_limit+1
 ) x;
 RETURN jsonb_build_object('items',CASE WHEN jsonb_array_length(v_items)>p_limit THEN v_items-(p_limit) ELSE v_items END,
 'next',CASE WHEN jsonb_array_length(v_items)>p_limit THEN v_items->(p_limit-1)->>'id' ELSE NULL END);
END $fn$;

CREATE FUNCTION public.pp_planner_owned_sticker_asset(p_planner_token text,p_edition text,p_version text,p_source_token text,p_asset text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp' AS $fn$
DECLARE v_order uuid; v_key text; v_asset jsonb;
BEGIN
 IF p_asset IS NULL OR p_asset !~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,199}$' THEN RETURN NULL; END IF;
 v_order:=public.pp_planner_sticker_source_order(p_planner_token,p_edition,p_version,p_source_token);
 IF v_order IS NULL THEN RETURN NULL; END IF;
 v_key:=public.pp_authorize_paid_r2_asset(p_source_token,p_asset);
 IF v_key IS NULL THEN RETURN NULL; END IF;
 -- Match immutable order storage reference, existing authorization, and verified ledger.
 BEGIN
 SELECT jsonb_build_object('key',r.r2_key,'bytes',r.source_bytes,'sha256',r.sha256,'mime','image/png') INTO STRICT v_asset
 FROM public.shop_order_assets s JOIN public.pop_peel_r2_objects r ON r.object_path=s.storage_path AND r.bucket_id='pop-peel-originals'
 WHERE s.order_id=v_order AND s.public_id=p_asset AND r.r2_key=v_key AND r.status='verified' AND r.verified_at IS NOT NULL
 AND r.source_bytes BETWEEN 8 AND 26214400 AND r.sha256 ~ '^[a-f0-9]{64}$' AND r.mime_type='image/png';
 EXCEPTION WHEN no_data_found OR too_many_rows THEN RETURN NULL; END;
 RETURN v_asset;
END $fn$;
REVOKE ALL ON FUNCTION public.pp_planner_sticker_source_order(text,text,text,text),public.pp_planner_owned_stickers(text,text,text,text,text,integer),public.pp_planner_owned_sticker_asset(text,text,text,text,text) FROM PUBLIC,pp_worker;
GRANT EXECUTE ON FUNCTION public.pp_planner_owned_stickers(text,text,text,text,text,integer),public.pp_planner_owned_sticker_asset(text,text,text,text,text) TO pp_worker;
COMMIT;
