-- Buyer-only planner file authorization. Keep existing PDF v2 / sticker v1
-- and Wedding v1 contracts. No storage URLs or credentials reach the buyer.
BEGIN;
CREATE OR REPLACE FUNCTION public.pp_private_planner_file(p_token text,p_file text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE edition text; parts text[]; object_path text; mime text; needs_full boolean;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[A-Za-z0-9_-]{43}$' OR p_file IS NULL THEN RETURN NULL; END IF;
 IF p_file IN ('wedding-party-planner-digital.pdf','wedding-party-planner-printable.pdf') THEN
   edition:='wedding-party-planner'; object_path:='wedding-party-planner/v1/'||p_file;
   mime:='application/pdf'; needs_full:=false;
 ELSE
   parts:=regexp_match(p_file,'^(everyday|wellness|creative|money)_(planner|stickers)_(en|es)[.](pdf|png)$');
   IF parts IS NULL OR (parts[2]='planner') IS DISTINCT FROM (parts[4]='pdf') THEN RETURN NULL; END IF;
   edition:=parts[1]; needs_full:=parts[2]='stickers';
   object_path:=(CASE WHEN needs_full THEN 'v1/' ELSE 'v2/' END)||p_file;
   mime:=CASE WHEN needs_full THEN 'image/png' ELSE 'application/pdf' END;
 END IF;
 IF NOT EXISTS (
   SELECT 1 FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
   JOIN public.shop_order_planners p ON p.order_id=o.id
   WHERE o.is_test=false AND o.status IN ('paid','fulfilled')
     AND a.payment_confirmed_at IS NOT NULL AND a.access_revoked_at IS NULL
     AND a.access_token_hash=encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')
     AND p.edition=edition AND (CASE WHEN edition='wedding-party-planner' THEN p.format='pdf'
       WHEN needs_full THEN p.format='full' ELSE p.format IN ('pdf','full') END)
 ) THEN RETURN NULL; END IF;
 RETURN (SELECT jsonb_build_object('key',r.r2_key,'bytes',r.source_bytes,'mime',r.mime_type,'sha256',r.sha256)
 FROM public.pop_peel_r2_objects r WHERE r.bucket_id='pop-peel-planner-delivery'
   AND r.object_path=pp_private_planner_file.object_path
   AND r.r2_key='planner-delivery/'||pp_private_planner_file.object_path
   AND r.status='verified' AND r.verified_at IS NOT NULL AND r.mime_type=mime
   AND r.source_bytes BETWEEN 8 AND 20971520 AND r.sha256 ~ '^[a-f0-9]{64}$');
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_private_planner_file(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_private_planner_file(text,text) TO pp_worker;
COMMIT;
