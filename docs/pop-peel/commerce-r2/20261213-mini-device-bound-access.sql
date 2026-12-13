-- Bind emailed confirmation to a private 256-bit secret held by the requesting app.
BEGIN;
alter table public.shop_mini_planner_access add column if not exists device_claim_hash text;
create unique index if not exists pp_mini_device_claim_hash_uq on public.shop_mini_planner_access(device_claim_hash) where device_claim_hash is not null;
create or replace function public.pp_mini_device_request(p_email text,p_language text,p_consent boolean,p_hash text,p_device text)
returns uuid language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare v_id uuid;
begin
 if p_device is null or p_device !~ '^[0-9a-f]{64}$' then return null;end if;
 v_id:=public.pp_mini_request(p_email,p_language,p_consent,p_hash);
 if v_id is not null then update public.shop_mini_planner_access set device_claim_hash=p_device where id=v_id;end if;
 return v_id;
end $$;
create or replace function public.pp_mini_device_verify(p_activation text)
returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare v_email text; v_language text; v_consent boolean;
begin
 if p_activation is null or p_activation !~ '^[0-9a-f]{64}$' then return false;end if;
 update public.shop_mini_planner_access set confirmed_at=now() where activation_hash=p_activation and device_claim_hash is not null and delivery_state='sent' and confirmed_at is null and expires_at>now() returning email,language,marketing_consent into v_email,v_language,v_consent;
 if not found then return false;end if;
 if v_consent then insert into public.shop_subscribers(email,language,source,email_verified_at) values(v_email,v_language,'starter-freebie',now()) on conflict(email) do nothing;end if;
 return true;
end $$;
create or replace function public.pp_mini_device_status(p_device text)
returns text language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare r public.shop_mini_planner_access%rowtype;
begin
 if p_device is null or p_device !~ '^[0-9a-f]{64}$' then return 'invalid';end if;
 select * into r from public.shop_mini_planner_access where device_claim_hash=p_device for update;
 if not found or r.expires_at<=now() or r.delivery_state='failed' then return 'invalid';end if;
 if r.delivery_state<>'sent' or r.confirmed_at is null then return 'pending';end if;
 -- The initiating app already holds the secret; promote its digest to the
 -- persistent access credential. Repeated status checks are idempotent.
 if r.access_hash is null then update public.shop_mini_planner_access set access_hash=p_device where id=r.id;end if;
 if r.access_hash is not null and r.access_hash<>p_device then return 'invalid';end if;
 return 'ready';
end $$;
revoke all on function public.pp_mini_device_request(text,text,boolean,text,text),public.pp_mini_device_verify(text),public.pp_mini_device_status(text) from public;
grant execute on function public.pp_mini_device_request(text,text,boolean,text,text),public.pp_mini_device_verify(text),public.pp_mini_device_status(text) to pp_worker;
-- Legacy confirmation cannot consume a device-bound activation.
create or replace function public.pp_mini_confirm(p_activation text,p_access text)
returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare v_email text; v_language text; v_consent boolean;
begin
 if p_activation is null or p_access is null or p_activation !~ '^[0-9a-f]{64}$' or p_access !~ '^[0-9a-f]{64}$' then return false;end if;
 update public.shop_mini_planner_access set access_hash=p_access,confirmed_at=now() where activation_hash=p_activation and device_claim_hash is null and delivery_state='sent' and confirmed_at is null and expires_at>now() returning email,language,marketing_consent into v_email,v_language,v_consent;
 if not found then return false;end if;
 if v_consent then insert into public.shop_subscribers(email,language,source,email_verified_at) values(v_email,v_language,'starter-freebie',now()) on conflict(email) do nothing;end if;
 return true;
end $$;
COMMIT;
