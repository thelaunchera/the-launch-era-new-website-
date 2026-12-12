-- Store visual overrides in existing Neon Studio settings. No new tables.
begin;
create or replace function public.pp_email_visuals_get(p_template text)
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select coalesce((select value from public.studio_settings where key='pp_email_visuals_'||p_template),'{}'::jsonb)
$$;
create or replace function public.pp_email_visuals_set(p_template text,p_role text,p_hash text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare v jsonb;
begin
 if p_template is null or p_template !~ '^[a-z0-9][a-z0-9-]{1,79}$' or p_role is null or p_role not in ('logo','hero') or (p_hash is not null and p_hash !~ '^[a-f0-9]{64}$') then raise exception 'Invalid visual'; end if;
 insert into public.studio_settings(key,value) values('pp_email_visuals_'||p_template,jsonb_build_object(p_role,p_hash))
 on conflict(key) do update set value=public.studio_settings.value||excluded.value
 returning value into v;
 return v;
end $$;
create or replace function public.pp_email_visuals_list()
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select coalesce(jsonb_object_agg(substring(key from 18),value),'{}'::jsonb) from public.studio_settings where key like 'pp\_email\_visuals\_%' escape '\'
$$;
revoke all on function public.pp_email_visuals_get(text),public.pp_email_visuals_set(text,text,text),public.pp_email_visuals_list() from public;
grant execute on function public.pp_email_visuals_get(text),public.pp_email_visuals_set(text,text,text),public.pp_email_visuals_list() to pp_worker;
commit;
