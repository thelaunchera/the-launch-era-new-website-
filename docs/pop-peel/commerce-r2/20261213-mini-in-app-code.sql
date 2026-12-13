-- Add an optional one-time code bound to the requesting device. No email-only access.
BEGIN;
alter table public.shop_mini_planner_access add column if not exists device_code_failures integer not null default 0;
create or replace function public.pp_mini_device_code(p_device text,p_activation text)
returns text language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare r public.shop_mini_planner_access%rowtype;
begin
 if p_device is null or p_activation is null or p_device !~ '^[0-9a-f]{64}$' or p_activation !~ '^[0-9a-f]{64}$' then return 'invalid';end if;
 select * into r from public.shop_mini_planner_access where device_claim_hash=p_device for update;
 if not found or r.expires_at<=now() or r.delivery_state<>'sent' then return 'invalid';end if;
 if r.confirmed_at is not null then return public.pp_mini_device_status(p_device);end if;
 if r.device_code_failures>=5 then return 'locked';end if;
 if r.activation_hash<>p_activation then
  update public.shop_mini_planner_access set device_code_failures=device_code_failures+1 where id=r.id;
  return 'invalid';
 end if;
 if not public.pp_mini_device_verify(p_activation) then return 'invalid';end if;
 return public.pp_mini_device_status(p_device);
end $$;
revoke all on function public.pp_mini_device_code(text,text) from public;
grant execute on function public.pp_mini_device_code(text,text) to pp_worker;
COMMIT;
