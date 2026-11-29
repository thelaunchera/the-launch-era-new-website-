CREATE OR REPLACE FUNCTION public.pp_assign_purchase_bonus(p_order uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare a public.pp_purchase_bonus_assignments%rowtype;
begin
 if not exists (select 1 from public.orders o join public.shop_checkout_attempts c on c.order_id=o.id where o.id=p_order and o.status in ('paid','fulfilled') and o.is_test=false and c.payment_confirmed_at is not null and c.access_revoked_at is null and o.total_cents>0) then return null; end if;
 -- Bonus Vault is for purchased stickers/packs and planners, not card-only orders.
 -- Card decoration claims are stored separately and do not count as purchases.
 if not (exists(select 1 from public.shop_order_assets s where s.order_id=p_order and s.quantity>0) or exists(select 1 from public.shop_order_planners pl where pl.order_id=p_order)) then return null; end if;
 select * into a from public.pp_purchase_bonus_assignments where order_id=p_order;
 if found then return to_jsonb(a); end if;
 insert into public.pp_purchase_bonus_assignments(order_id,resource_key,title,delivery_url)
 select p_order,r.resource_key,r.title,r.delivery_url from public.pp_purchase_bonus_resources r
 where r.language='en' and r.enabled and r.copy_access_verified and r.adaptation_reviewed and r.license_owner_confirmed and r.delivery_url ~ '^https://(canva[.]link|www[.]canva[.]com|canva[.]com)/'
 order by md5(p_order::text||':'||r.resource_key) limit 1 on conflict (order_id) do nothing;
 select * into a from public.pp_purchase_bonus_assignments where order_id=p_order;
 if not found then return null; end if;
 return to_jsonb(a);
end $function$
;
