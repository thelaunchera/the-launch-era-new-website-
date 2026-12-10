-- Pop & Peel Studio: owner-only, read-only Neon orders/customer registry.
-- No customer/payment mutation, no free-code reissue, and no public data API grants.
CREATE OR REPLACE FUNCTION public.pp_studio_commerce_read(
 p_subject uuid,p_kind text,p_offset integer DEFAULT 0,p_limit integer DEFAULT 50,
 p_search text DEFAULT '',p_status text DEFAULT 'all',p_customer uuid DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog','public','pg_temp'
AS $function$
DECLARE v_rows jsonb := '[]'::jsonb; v_total bigint := 0;
 v_search text := btrim(coalesce(p_search,'')); v_status text := lower(coalesce(p_status,'all'));
BEGIN
 IF NOT public.pp_studio_neon_admin_allowed(p_subject) THEN
   RAISE EXCEPTION 'Unauthorized Studio administration' USING ERRCODE='42501';
 END IF;
 IF p_kind NOT IN ('orders','customers','customer_orders')
   OR p_offset IS NULL OR p_offset<0 OR p_offset>100000
   OR p_limit IS NULL OR p_limit<1 OR p_limit>100
   OR length(v_search)>100 OR v_status NOT IN ('all','paid','free','pending','failed','fulfilled')
   OR (p_kind='customer_orders' AND p_customer IS NULL)
   OR (p_kind='customers' AND (v_status<>'all' OR p_customer IS NOT NULL))
 THEN RAISE EXCEPTION 'Invalid Studio listing parameters' USING ERRCODE='22023'; END IF;
 IF p_kind='customers' THEN
   SELECT count(*) INTO v_total FROM public.customers c
    WHERE (v_search='' OR c.email ILIKE '%'||v_search||'%' OR c.name ILIKE '%'||v_search||'%' OR c.id::text ILIKE '%'||v_search||'%');
   SELECT coalesce(jsonb_agg(to_jsonb(z) ORDER BY z.created_at DESC,z.id DESC),'[]'::jsonb) INTO v_rows
   FROM (
     SELECT c.id,c.name,c.email,c.created_at,
       (SELECT count(*) FROM public.orders o WHERE o.customer_id=c.id AND NOT o.is_test) AS orders_count,
       (SELECT count(*) FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
        WHERE o.customer_id=c.id AND NOT o.is_test AND a.free_confirmed_at IS NOT NULL
          AND o.total_cents=0 AND o.status IN ('paid','fulfilled')) AS free_orders,
       (SELECT count(*) FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
        WHERE o.customer_id=c.id AND NOT o.is_test AND a.payment_confirmed_at IS NOT NULL
          AND a.stripe_session_id IS NOT NULL AND o.status IN ('paid','fulfilled')) AS paid_orders,
       (SELECT coalesce(sum(o.total_cents),0) FROM public.orders o JOIN public.shop_checkout_attempts a ON a.order_id=o.id
        WHERE o.customer_id=c.id AND NOT o.is_test AND a.payment_confirmed_at IS NOT NULL
          AND a.stripe_session_id IS NOT NULL AND o.status IN ('paid','fulfilled')) AS paid_cents
     FROM public.customers c
     WHERE (v_search='' OR c.email ILIKE '%'||v_search||'%' OR c.name ILIKE '%'||v_search||'%' OR c.id::text ILIKE '%'||v_search||'%')
     ORDER BY c.created_at DESC,c.id DESC LIMIT p_limit OFFSET p_offset
   ) z;
 ELSE
   SELECT count(*) INTO v_total FROM public.orders o
     LEFT JOIN public.shop_checkout_attempts a ON a.order_id=o.id
     LEFT JOIN public.customers c ON c.id=o.customer_id
     LEFT JOIN public.shop_delivery_jobs j ON j.order_id=o.id
   WHERE NOT o.is_test AND (p_kind<>'customer_orders' OR o.customer_id=p_customer)
     AND (v_search='' OR o.id::text ILIKE '%'||v_search||'%' OR coalesce(a.checkout_email,c.email,'') ILIKE '%'||v_search||'%'
      OR EXISTS(SELECT 1 FROM public.shop_order_assets x WHERE x.order_id=o.id
         AND (x.title ILIKE '%'||v_search||'%' OR x.public_id ILIKE '%'||v_search||'%')))
     AND (v_status='all'
       OR v_status='free' AND a.free_confirmed_at IS NOT NULL AND o.total_cents=0 AND o.status IN ('paid','fulfilled')
       OR v_status='paid' AND a.payment_confirmed_at IS NOT NULL AND a.stripe_session_id IS NOT NULL AND o.status IN ('paid','fulfilled')
       OR v_status='pending' AND o.status='pending'
       OR v_status='failed' AND j.status='failed'
       OR v_status='fulfilled' AND o.status='fulfilled');
   SELECT coalesce(jsonb_agg(to_jsonb(z) ORDER BY z.created_at DESC,z.id DESC),'[]'::jsonb) INTO v_rows
   FROM (
     SELECT o.id,o.customer_id,coalesce(c.name,'') AS customer_name,
       coalesce(a.checkout_email,c.email,'') AS email,
       o.status,o.currency,o.total_cents,o.created_at,
       CASE WHEN a.free_confirmed_at IS NOT NULL AND o.total_cents=0
            THEN 'free' WHEN a.payment_confirmed_at IS NOT NULL AND a.stripe_session_id IS NOT NULL
            THEN 'paid' ELSE 'pending' END AS payment_kind,
       (a.payment_confirmed_at IS NOT NULL) AS stripe_confirmed,
       (a.free_confirmed_at IS NOT NULL) AS free_confirmed,
       (a.access_revoked_at IS NOT NULL) AS access_revoked,
       coalesce(j.status,'none') AS delivery_status,
       coalesce(j.attempts,0) AS delivery_attempts,
       j.sent_at AS delivery_sent_at,
       j.provider_message_id AS resend_message_id,
       coalesce((SELECT jsonb_agg(jsonb_build_object('public_id',x.public_id,'title',x.title,'quantity',x.quantity)
         ORDER BY x.public_id) FROM public.shop_order_assets x WHERE x.order_id=o.id),'[]'::jsonb) AS items
     FROM public.orders o
       LEFT JOIN public.shop_checkout_attempts a ON a.order_id=o.id
       LEFT JOIN public.customers c ON c.id=o.customer_id
       LEFT JOIN public.shop_delivery_jobs j ON j.order_id=o.id
     WHERE NOT o.is_test AND (p_kind<>'customer_orders' OR o.customer_id=p_customer)
       AND (v_search='' OR o.id::text ILIKE '%'||v_search||'%' OR coalesce(a.checkout_email,c.email,'') ILIKE '%'||v_search||'%'
         OR EXISTS(SELECT 1 FROM public.shop_order_assets x WHERE x.order_id=o.id
           AND (x.title ILIKE '%'||v_search||'%' OR x.public_id ILIKE '%'||v_search||'%')))
       AND (v_status='all'
         OR v_status='free' AND a.free_confirmed_at IS NOT NULL AND o.total_cents=0 AND o.status IN ('paid','fulfilled')
         OR v_status='paid' AND a.payment_confirmed_at IS NOT NULL AND a.stripe_session_id IS NOT NULL AND o.status IN ('paid','fulfilled')
         OR v_status='pending' AND o.status='pending'
         OR v_status='failed' AND j.status='failed'
         OR v_status='fulfilled' AND o.status='fulfilled')
     ORDER BY o.created_at DESC,o.id DESC LIMIT p_limit OFFSET p_offset
   ) z;
 END IF;
 RETURN jsonb_build_object('kind',p_kind,'total',v_total,'offset',p_offset,'limit',p_limit,'rows',v_rows);
END
$function$;
REVOKE ALL ON FUNCTION public.pp_studio_commerce_read(uuid,text,integer,integer,text,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_commerce_read(uuid,text,integer,integer,text,text,uuid) TO pp_worker;
