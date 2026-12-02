create table if not exists public.slg_app_auth_link_requests (
  id uuid primary key default gen_random_uuid(),
  app_id text not null,
  email_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists slg_app_auth_link_requests_window_idx
  on public.slg_app_auth_link_requests(app_id,email_hash,created_at desc);
alter table public.slg_app_auth_link_requests enable row level security;
revoke all on public.slg_app_auth_link_requests from anon, authenticated;
grant all on public.slg_app_auth_link_requests to service_role;

create or replace function public.slg_consume_app_auth_link_rate_limit(
  p_app_id text,
  p_email_hash text,
  p_limit integer default 3
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_count integer;
begin
  delete from public.slg_app_auth_link_requests
   where created_at < now() - interval '1 day';
  select count(*) into v_count
    from public.slg_app_auth_link_requests
   where app_id=p_app_id
     and email_hash=p_email_hash
     and created_at > now() - interval '15 minutes';
  if v_count >= greatest(1,least(coalesce(p_limit,3),10)) then
    return false;
  end if;
  insert into public.slg_app_auth_link_requests(app_id,email_hash)
  values(p_app_id,p_email_hash);
  return true;
end;
$$;
revoke all on function public.slg_consume_app_auth_link_rate_limit(text,text,integer) from public, anon, authenticated;
grant execute on function public.slg_consume_app_auth_link_rate_limit(text,text,integer) to service_role;

create or replace function public.slg_app_auth_user_lookup(p_email text)
returns table(user_id uuid,email_confirmed_at timestamptz)
language sql
security definer
set search_path = ''
as $$
  select u.id,u.email_confirmed_at
    from auth.users u
   where lower(u.email)=lower(p_email)
   order by u.created_at desc
   limit 1;
$$;
revoke all on function public.slg_app_auth_user_lookup(text) from public, anon, authenticated;
grant execute on function public.slg_app_auth_user_lookup(text) to service_role;
