-- Additive, least-privilege Mini Planner email delivery on the existing Neon database.
begin;
alter table public.shop_mini_planner_access add column if not exists provider_message_id text;
create or replace function public.pp_mini_request(p_email text,p_language text,p_consent boolean,p_hash text)
returns uuid language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if p_email is null or length(p_email)>254 or p_email<>lower(btrim(p_email)) or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or p_language is null or p_language not in ('en','es') or p_consent is null or p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'Invalid request'; end if;
 return public.shop_request_mini_access(p_email,p_language,p_consent,p_hash);
end $$;
create or replace function public.pp_mini_mark(p_id uuid,p_provider text,p_sent boolean)
returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
 if p_sent is null or (p_sent and (p_provider is null or p_provider !~ '^[A-Za-z0-9_-]{8,128}$')) or (not p_sent and p_provider is not null) then return false; end if;
 update public.shop_mini_planner_access set delivery_state=case when p_sent then 'sent' else 'failed' end,provider_message_id=p_provider where id=p_id and delivery_state='pending' and confirmed_at is null;
 return found;
end $$;
create or replace function public.pp_mini_confirm(p_activation text,p_access text)
returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare v_email text; v_language text; v_consent boolean;
begin
 if p_activation is null or p_access is null or p_activation !~ '^[0-9a-f]{64}$' or p_access !~ '^[0-9a-f]{64}$' then return false; end if;
 update public.shop_mini_planner_access set access_hash=p_access,confirmed_at=now() where activation_hash=p_activation and delivery_state='sent' and confirmed_at is null and expires_at>now() returning email,language,marketing_consent into v_email,v_language,v_consent;
 if not found then return false; end if;
 if v_consent then insert into public.shop_subscribers(email,language,source,email_verified_at) values(v_email,v_language,'starter-freebie',now()) on conflict(email) do nothing; end if;
 return true;
end $$;
create or replace function public.pp_mini_validate(p_access text)
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select exists(select 1 from public.shop_mini_planner_access where access_hash=p_access and confirmed_at is not null and delivery_state='sent' and p_access ~ '^[0-9a-f]{64}$')
$$;
revoke all on function public.pp_mini_request(text,text,boolean,text),public.pp_mini_mark(uuid,text,boolean),public.pp_mini_confirm(text,text),public.pp_mini_validate(text) from public;
grant execute on function public.pp_mini_request(text,text,boolean,text),public.pp_mini_mark(uuid,text,boolean),public.pp_mini_confirm(text,text),public.pp_mini_validate(text) to pp_worker;
commit;
