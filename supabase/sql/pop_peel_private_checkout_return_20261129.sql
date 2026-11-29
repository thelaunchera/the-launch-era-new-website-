-- Same-browser return credential; never a public order ID or payment assertion.
alter table public.shop_checkout_attempts add column if not exists browser_return_hash text check(browser_return_hash is null or browser_return_hash ~ '^[0-9a-f]{64}$'), add column if not exists browser_return_expires_at timestamptz;
create or replace function public.pp_bind_checkout_return(p_request uuid,p_hash text) returns boolean language plpgsql set search_path='' as $$
begin
 if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then return false; end if;
 update public.shop_checkout_attempts set browser_return_hash=p_hash,browser_return_expires_at=now()+interval '48 hours' where checkout_request_id=p_request and stripe_session_id is not null and payment_confirmed_at is null and access_revoked_at is null and (browser_return_hash is null or browser_return_hash=p_hash);
 return found;
end $$;
revoke all on function public.pp_bind_checkout_return(uuid,text) from public,anon,authenticated;
grant execute on function public.pp_bind_checkout_return(uuid,text) to service_role;
create or replace function public.pp_resolve_checkout_return(p_request uuid,p_hash text) returns jsonb language plpgsql set search_path='' as $$
declare a record; t text;
begin
 if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then return null; end if;
 select c.order_id,c.access_token_hash,c.payment_confirmed_at,c.delivery_locale,o.status,o.is_test into a from public.shop_checkout_attempts c join public.orders o on o.id=c.order_id where c.checkout_request_id=p_request and c.browser_return_hash=p_hash and c.browser_return_expires_at>now() and c.access_revoked_at is null and c.stripe_session_id is not null;
 if not found or a.is_test or a.status in ('refunded','cancelled') then return null; end if;
 if a.payment_confirmed_at is null or a.status not in ('paid','fulfilled') or a.access_token_hash is null then return jsonb_build_object('status','pending'); end if;
 select rtrim(translate(encode(extensions.hmac(convert_to('pop-peel-make-v1:'||a.order_id::text,'UTF8'),secret,'sha256'),'base64'),'+/','-_'),'=') into t from pop_peel_private.delivery_key where singleton;
 return jsonb_build_object('status','ready','order_id',a.order_id,'hash',a.access_token_hash,'locale',a.delivery_locale,'bridge_token',t);
end $$;
revoke all on function public.pp_resolve_checkout_return(uuid,text) from public,anon,authenticated;
grant execute on function public.pp_resolve_checkout_return(uuid,text) to service_role;
