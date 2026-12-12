-- Signed legacy one-click compatibility, independent of marketing send activation.
begin;
create or replace function public.pp_marketing_legacy_optout(p_token text,p_bridge text)
returns text language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare c record; v_id uuid; expected text;
begin
 if p_bridge is null or length(p_bridge)<>72 or p_token is null or p_token !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[A-Za-z0-9_-]{43}$' then return 'denied';end if;
 select scheduler_token,signing_secret into c from public.shop_email_worker_config where id;
 if not found or c.scheduler_token is null or coalesce(length(c.signing_secret),0)<32 or extensions.digest(c.scheduler_token,'sha256')<>extensions.digest(p_bridge,'sha256') then return 'denied';end if;
 v_id:=split_part(p_token,'.',1)::uuid;
 expected:=v_id::text||'.'||rtrim(translate(encode(extensions.hmac(convert_to('pop-peel-email-v1:unsubscribe:'||v_id::text,'UTF8'),convert_to(c.signing_secret,'UTF8'),'sha256'),'base64'),'+/','-_'),'=');
 if expected is null or extensions.digest(expected,'sha256')<>extensions.digest(p_token,'sha256') then return 'denied';end if;
 if not exists(select 1 from public.shop_subscribers where id=v_id) then return 'legacy_only';end if;
 return case when public.pp_marketing_unsubscribe(p_token) then 'mirrored' else 'denied' end;
end $$;
revoke all on function public.pp_marketing_legacy_optout(text,text) from public;
grant execute on function public.pp_marketing_legacy_optout(text,text) to pp_worker;
commit;
