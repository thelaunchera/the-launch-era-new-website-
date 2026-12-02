create table if not exists public.coach_email_accounts (
  coach_id uuid primary key references auth.users(id) on delete cascade,
  grant_id text not null unique,
  email text not null,
  provider text,
  grant_status text not null default 'valid' check (grant_status in ('valid','invalid','revoked')),
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.coach_email_oauth_states (
  state_hash text primary key,
  coach_id uuid not null references auth.users(id) on delete cascade,
  code_verifier text not null,
  expires_at timestamptz not null,
  used_at timestamptz
);
create table if not exists public.coach_email_preferences (
  coach_id uuid primary key references auth.users(id) on delete cascade,
  inquiry_followups boolean not null default false,
  new_client_followups boolean not null default false,
  session_reminders boolean not null default false,
  checkin_reminders boolean not null default false,
  updated_at timestamptz not null default now()
);
create table if not exists public.coach_email_templates (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  event_key text not null check (event_key in ('inquiry','new_client','session_reminder','checkin_reminder')),
  language text not null default 'en' check (language in ('en','es')),
  subject text not null,
  body text not null,
  updated_at timestamptz not null default now(),
  unique(coach_id,event_key,language)
);
create table if not exists public.coach_email_log (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  recipient text not null,
  subject text not null,
  provider_message_id text,
  thread_id text,
  event_key text,
  status text not null default 'sent',
  sent_at timestamptz not null default now()
);
alter table public.coach_email_accounts enable row level security;
alter table public.coach_email_oauth_states enable row level security;
alter table public.coach_email_preferences enable row level security;
alter table public.coach_email_templates enable row level security;
alter table public.coach_email_log enable row level security;
revoke all on public.coach_email_accounts, public.coach_email_oauth_states, public.coach_email_preferences, public.coach_email_templates, public.coach_email_log from anon, authenticated;
