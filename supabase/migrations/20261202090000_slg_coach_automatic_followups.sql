alter table public.coach_email_preferences
  add column if not exists timezone text not null default 'America/New_York';

create table if not exists public.coach_email_queue (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users(id) on delete cascade,
  event_key text not null,
  event_type text not null check (event_type in ('inquiry','new_client','session_reminder','checkin_reminder')),
  recipient text not null,
  subject text not null,
  body text not null,
  locale text not null default 'en' check (locale in ('en','es')),
  scheduled_at timestamptz not null,
  next_attempt_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','sending','sent','failed','needs_review','cancelled')),
  attempt_count integer not null default 0,
  locked_at timestamptz,
  sent_at timestamptz,
  provider_message_id text,
  last_error text,
  created_at timestamptz not null default now(),
  unique (coach_id,event_key)
);
create index if not exists coach_email_queue_due_idx
  on public.coach_email_queue(status,next_attempt_at,scheduled_at)
  where status in ('pending','failed');
create index if not exists coach_email_queue_coach_idx
  on public.coach_email_queue(coach_id,created_at desc);
alter table public.coach_email_queue enable row level security;
revoke all on public.coach_email_queue from anon, authenticated;
grant all on public.coach_email_queue to service_role;

do $$
begin
  if not exists (select 1 from vault.secrets where name='slg_coach_automation_token') then
    perform vault.create_secret(encode(gen_random_bytes(32),'hex'),'slg_coach_automation_token','Private bearer token for the Self Love Gym coaching follow-up worker');
  end if;
end $$;

create or replace function public.slg_verify_coach_automation_token(p_token text)
returns boolean language sql security definer set search_path = ''
as $$
  select p_token is not null and exists (
    select 1 from vault.decrypted_secrets
    where name='slg_coach_automation_token' and decrypted_secret=p_token
  );
$$;
revoke all on function public.slg_verify_coach_automation_token(text) from public, anon, authenticated;
grant execute on function public.slg_verify_coach_automation_token(text) to service_role;

create or replace function public.slg_claim_coach_email_queue(p_limit integer default 25)
returns setof public.coach_email_queue
language plpgsql security definer set search_path = ''
as $$
begin
  update public.coach_email_queue
     set status='needs_review',locked_at=null,
         last_error=coalesce(last_error,'Worker lock expired; delivery outcome requires review.')
   where status='sending' and locked_at < now()-interval '15 minutes';
  return query
  with picked as (
    select q.id from public.coach_email_queue q
     where q.status in ('pending','failed')
       and q.next_attempt_at <= now() and q.attempt_count < 3
     order by q.scheduled_at,q.created_at
     for update skip locked
     limit greatest(1,least(coalesce(p_limit,25),100))
  )
  update public.coach_email_queue q
     set status='sending',attempt_count=q.attempt_count+1,locked_at=now(),last_error=null
    from picked where q.id=picked.id
  returning q.*;
end;
$$;
revoke all on function public.slg_claim_coach_email_queue(integer) from public, anon, authenticated;
grant execute on function public.slg_claim_coach_email_queue(integer) to service_role;

select cron.schedule(
  'slg-coach-automation-every-2-minutes',
  '*/2 * * * *',
  $job$
    select net.http_post(
      url := 'https://atrkarecooxkzmpkxrdu.supabase.co/functions/v1/slg-coach-automation-worker',
      headers := jsonb_build_object(
        'Content-Type','application/json',
        'x-slg-automation-token',(select decrypted_secret from vault.decrypted_secrets where name='slg_coach_automation_token')
      ),
      body := jsonb_build_object('trigger','pg_cron'),
      timeout_milliseconds := 20000
    );
  $job$
);