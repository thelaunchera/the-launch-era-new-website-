-- Keep the Make Drive-import webhook in Supabase Vault; expose it only to the service role.
create or replace function public.get_pop_peel_drive_import_webhook()
returns text
language sql
security definer
set search_path = vault, pg_temp
as $$
  select decrypted_secret
  from vault.decrypted_secrets
  where name = 'pop_peel_drive_import_webhook'
  limit 1;
$$;

revoke all on function public.get_pop_peel_drive_import_webhook() from public, anon, authenticated;
grant execute on function public.get_pop_peel_drive_import_webhook() to service_role;

comment on function public.get_pop_peel_drive_import_webhook()
is 'Returns the private Make webhook URL for Pop & Peel Drive original imports; callable only by service_role.';
