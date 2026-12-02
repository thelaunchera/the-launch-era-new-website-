create or replace function public.slg_app_email_make_webhook_url()
returns text
language sql
security definer
set search_path = ''
as $$
  select decrypted_secret
  from vault.decrypted_secrets
  where name='slg_app_email_make_webhook'
  limit 1;
$$;
revoke all on function public.slg_app_email_make_webhook_url() from public, anon, authenticated;
grant execute on function public.slg_app_email_make_webhook_url() to service_role;