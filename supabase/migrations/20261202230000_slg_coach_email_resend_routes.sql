create or replace function public.slg_coach_email_routes()
returns jsonb
language sql
security definer
set search_path = public, vault
as $$
  select decrypted_secret::jsonb
  from vault.decrypted_secrets
  where name = 'slg_coach_email_routes'
  limit 1
$$;

revoke all on function public.slg_coach_email_routes() from public, anon, authenticated;
grant execute on function public.slg_coach_email_routes() to service_role;
