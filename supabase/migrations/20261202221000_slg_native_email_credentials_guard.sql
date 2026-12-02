alter table public.coach_email_accounts
  drop constraint if exists coach_email_accounts_native_credentials_check;
alter table public.coach_email_accounts
  add constraint coach_email_accounts_native_credentials_check
  check (
    grant_status <> 'valid'
    or (
      provider is not null
      and provider in ('google','microsoft')
      and refresh_token_encrypted is not null
      and position('@' in email) > 1
    )
  );
