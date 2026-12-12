-- Existing private Card Club gift tables; no new service or public access.
begin;
create or replace function public.pp_card_gift_enabled()
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select exists(select 1 from public.shop_card_auto_gift_config where id and enabled)
$$;
create or replace function public.pp_card_test_redeem_gift(p_request uuid,p_code text,p_cards jsonb,p_total integer,p_email text,p_locale text,p_gifts jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare result jsonb; gift jsonb; recipient text; k text; oid uuid; c record; state text; stored_email text;
begin
 if jsonb_typeof(p_gifts) is distinct from 'array' or jsonb_array_length(p_gifts)>1 then raise exception 'Unavailable'; end if;
 if jsonb_array_length(p_gifts)=1 then
  gift:=p_gifts->0;recipient:=lower(btrim(gift->>'email'));k:=gift->>'card_key';
  if not public.pp_card_gift_enabled() or jsonb_typeof(gift) is distinct from 'object' or gift->'confirm' is distinct from 'true'::jsonb or k is null or k is distinct from p_cards#>>'{0,key}' or recipient is null or length(recipient)>254 or recipient !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then raise exception 'Unavailable'; end if;
 end if;
 result:=public.pp_card_test_redeem(p_request,p_code,p_cards,p_total,p_email,p_locale);
 if result->>'status' is distinct from 'ready' or recipient is null then return result; end if;
 oid:=(result->>'order_id')::uuid;
 select share_id,design_id into strict c from public.shop_order_cards where order_id=oid and card_key=k;
 if c.share_id is null or not pop_peel_private.pp_card_test_entitled(oid) then raise exception 'Unavailable'; end if;
 insert into public.shop_card_gift_deliveries(order_id,card_key,recipient_email,status) values(oid,k,recipient,'sending') on conflict do nothing;
 if found then
  return result||jsonb_build_object('gift_status','sending','gift',jsonb_build_object('order_id',oid,'card_key',k,'recipient_email',recipient,'share_id',c.share_id,'design_id',c.design_id,'locale',p_locale));
 end if;
 select status,recipient_email into strict state,stored_email from public.shop_card_gift_deliveries where order_id=oid and card_key=k;
 if stored_email is distinct from recipient then raise exception 'Unavailable'; end if;
 return result||jsonb_build_object('gift_status',state);
end $$;
create or replace function public.pp_claim_paid_card_gift()
returns jsonb language sql security definer set search_path=pg_catalog,pg_temp as $$
 select public.shop_claim_auto_gift()
$$;
create or replace function public.pp_authorize_card_gift(p_order uuid,p_card text,p_recipient text,p_share uuid)
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select public.pp_card_gift_enabled() and exists(
  select 1 from public.shop_card_gift_deliveries d join public.shop_order_cards c on c.order_id=d.order_id and c.card_key=d.card_key
  join public.shop_checkout_attempts a on a.order_id=d.order_id join public.orders o on o.id=d.order_id
  where d.order_id=p_order and d.card_key=p_card and d.recipient_email=p_recipient and c.share_id=p_share
   and d.status='sending' and a.access_revoked_at is null and o.status in ('paid','fulfilled')
   and ((a.payment_confirmed_at is not null and a.stripe_session_id like 'cs_live_%' and o.is_test=false) or pop_peel_private.pp_card_test_entitled(p_order)))
$$;
create or replace function public.pp_finish_card_gift(p_order uuid,p_card text,p_provider text)
returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if p_provider is not null and p_provider !~ '^[A-Za-z0-9_-]{8,128}$' then return false; end if;
 update public.shop_card_gift_deliveries set status=case when p_provider is null then 'review' else 'accepted' end,provider_id=p_provider where order_id=p_order and card_key=p_card and status='sending';
 return found;
end $$;
revoke all on function public.pp_card_gift_enabled(),public.pp_card_test_redeem_gift(uuid,text,jsonb,integer,text,text,jsonb),public.pp_claim_paid_card_gift(),public.pp_authorize_card_gift(uuid,text,text,uuid),public.pp_finish_card_gift(uuid,text,text) from public;
grant execute on function public.pp_card_gift_enabled(),public.pp_card_test_redeem_gift(uuid,text,jsonb,integer,text,text,jsonb),public.pp_claim_paid_card_gift(),public.pp_authorize_card_gift(uuid,text,text,uuid),public.pp_finish_card_gift(uuid,text,text) to pp_worker;
commit;
