-- Replace the former mailbox adapter credentials with per-coach, encrypted native OAuth refresh tokens.
alter table public.coach_email_accounts
  alter column grant_id drop not null,
  add column if not exists refresh_token_encrypted text,
  add column if not exists token_expires_at timestamptz;

alter table public.coach_email_accounts
  drop constraint if exists coach_email_accounts_provider_check;
alter table public.coach_email_accounts
  add constraint coach_email_accounts_provider_check
  check (provider is null or provider in ('google','microsoft'));

alter table public.coach_email_oauth_states
  add column if not exists provider text;
alter table public.coach_email_oauth_states
  drop constraint if exists coach_email_oauth_states_provider_check;
alter table public.coach_email_oauth_states
  add constraint coach_email_oauth_states_provider_check
  check (provider is null or provider in ('google','microsoft'));

-- Legacy Nylas grants are intentionally disconnected; coaches reconnect directly with Google or Microsoft.
update public.coach_email_accounts
set grant_status='revoked', grant_id=null, refresh_token_encrypted=null, token_expires_at=null, updated_at=now()
where provider is null or provider not in ('google','microsoft') or refresh_token_encrypted is null;

create index if not exists coach_email_oauth_states_expiry_idx
  on public.coach_email_oauth_states (expires_at);

alter table public.coach_email_accounts
  drop constraint if exists coach_email_accounts_native_credentials_check;
alter table public.coach_email_accounts
  add constraint coach_email_accounts_native_credentials_check
  check (
    grant_status <> 'valid'
    or (provider in ('google','microsoft') and refresh_token_encrypted is not null and position('@' in email) > 1)
  );
