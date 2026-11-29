begin;
create table public.shop_card_auto_gift_config(
 id boolean primary key default true check(id),
 enabled boolean not null default false
);
alter table public.shop_card_auto_gift_config enable row level security;
revoke all on public.shop_card_auto_gift_config from public,anon,authenticated;
grant select,update on public.shop_card_auto_gift_config to service_role;
insert into public.shop_card_auto_gift_config(id) values(true);
create table public.shop_card_auto_gift_intents(
 checkout_request_id uuid not null,
 card_key text not null check(card_key ~ '^[a-zA-Z0-9-]{1,80}$'),
 recipient_email text not null check(length(recipient_email) between 3 and 254),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '48 hours',
 primary key(checkout_request_id,card_key)
);
alter table public.shop_card_auto_gift_intents enable row level security;
revoke all on public.shop_card_auto_gift_intents from public,anon,authenticated;
grant select,insert,delete on public.shop_card_auto_gift_intents to service_role;
-- A request is immutable; a new checkout request is required to change recipients.
create function public.shop_stage_auto_gift(p_request uuid,p_gifts jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare v jsonb; k text; e text;
begin
 if not exists(select 1 from public.shop_card_auto_gift_config where id and enabled) then return false; end if;
 if jsonb_typeof(p_gifts) is distinct from 'array' or jsonb_array_length(p_gifts)>25 then return false; end if;
 if exists(select 1 from public.shop_checkout_attempts where checkout_request_id=p_request) then return false; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request::text,0));
 for v in select value from jsonb_array_elements(p_gifts) loop
   k:=v->>'card_key'; e:=lower(trim(v->>'email'));
   if k is null or k !~ '^[a-zA-Z0-9-]{1,80}$' or e is null or length(e)>254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then raise exception 'invalid gift'; end if;
   if exists(select 1 from public.shop_card_auto_gift_intents where checkout_request_id=p_request and card_key=k and recipient_email<>e) then raise exception 'recipient changed'; end if;
   insert into public.shop_card_auto_gift_intents(checkout_request_id,card_key,recipient_email) values(p_request,k,e) on conflict do nothing;
 end loop;
 return true;
end;
$$;
revoke all on function public.shop_stage_auto_gift(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.shop_stage_auto_gift(uuid,jsonb) to service_role;
-- Share the existing manual delivery ledger: one gift email per purchased card.
-- Both auto and manual send compete on its primary key; no second provider send.
create function public.shop_claim_auto_gift()
returns jsonb language plpgsql security invoker set search_path='' as $$
declare v record; claimed integer;
begin
 if not exists(select 1 from public.shop_card_auto_gift_config where id and enabled) then return null; end if;
 delete from public.shop_card_auto_gift_intents where expires_at<=now();
 select i.checkout_request_id,i.card_key,i.recipient_email,a.order_id,c.share_id,c.design_id,a.delivery_locale
 into v from public.shop_card_auto_gift_intents i
 join public.shop_checkout_attempts a on a.checkout_request_id=i.checkout_request_id
 join public.orders o on o.id=a.order_id
 join public.shop_order_cards c on c.order_id=o.id and c.card_key=i.card_key
 where i.expires_at>now() and a.payment_confirmed_at>=i.created_at and a.access_revoked_at is null
 and a.stripe_session_id like 'cs_live_%' and o.is_test=false and o.status in ('paid','fulfilled')
 and c.share_id is not null
 and not exists(select 1 from public.shop_card_gift_deliveries d where d.order_id=o.id and d.card_key=i.card_key)
 order by a.payment_confirmed_at limit 1 for update of i skip locked;
 if not found then return null; end if;
 insert into public.shop_card_gift_deliveries(order_id,card_key,recipient_email,status)
 values(v.order_id,v.card_key,v.recipient_email,'sending') on conflict do nothing;
 get diagnostics claimed=row_count;
 delete from public.shop_card_auto_gift_intents where checkout_request_id=v.checkout_request_id and card_key=v.card_key;
 if claimed<>1 then return null; end if;
 return jsonb_build_object('order_id',v.order_id,'card_key',v.card_key,'recipient_email',v.recipient_email,'share_id',v.share_id,'design_id',v.design_id,'locale',v.delivery_locale);
end;
$$;
revoke all on function public.shop_claim_auto_gift() from public,anon,authenticated;
grant execute on function public.shop_claim_auto_gift() to service_role;
commit;
