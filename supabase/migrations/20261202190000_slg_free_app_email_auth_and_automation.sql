alter table public.slg_app_email_preferences
  add column if not exists consent_at timestamptz,
  add column if not exists consent_source text,
  add column if not exists consent_version text,
  add column if not exists unsubscribed_at timestamptz,
  add column if not exists unsubscribe_token uuid not null default gen_random_uuid();

alter table public.slg_app_email_events
  add column if not exists recipient_email text,
  add column if not exists locale text not null default 'en',
  add column if not exists attempt_count integer not null default 0,
  add column if not exists locked_at timestamptz,
  add column if not exists next_attempt_at timestamptz not null default now(),
  add column if not exists last_error text,
  add column if not exists idempotency_key text;

create index if not exists slg_app_email_events_due_idx
  on public.slg_app_email_events(status,next_attempt_at,scheduled_at)
  where status in ('queued','failed');

alter table public.slg_app_email_preferences enable row level security;
drop policy if exists slg_app_email_preferences_owner_all on public.slg_app_email_preferences;
drop policy if exists slg_app_email_preferences_owner_read on public.slg_app_email_preferences;
create policy slg_app_email_preferences_owner_read
  on public.slg_app_email_preferences for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.slg_app_email_preferences from anon;
revoke insert, update, delete on public.slg_app_email_preferences from authenticated;
grant select on public.slg_app_email_preferences to authenticated;

alter table public.slg_app_email_events enable row level security;
revoke all on public.slg_app_email_events from anon, authenticated;
grant all on public.slg_app_email_events to service_role;

create or replace function public.slg_verify_app_email_worker_token(p_token text)
returns boolean
language sql security definer set search_path = ''
as $$
  select p_token is not null and exists (
    select 1 from vault.decrypted_secrets
    where name='slg_app_email_worker_token' and decrypted_secret=p_token
  );
$$;
revoke all on function public.slg_verify_app_email_worker_token(text) from public, anon, authenticated;
grant execute on function public.slg_verify_app_email_worker_token(text) to service_role;

create or replace function public.slg_claim_app_email_events(p_limit integer default 25)
returns setof public.slg_app_email_events
language plpgsql security definer set search_path = ''
as $$
begin
  update public.slg_app_email_events
     set status='failed', locked_at=null,
         next_attempt_at=now()+interval '15 minutes',
         last_error=coalesce(last_error,'Email worker lease expired; retry is protected by an idempotency key.')
   where status='sending' and locked_at < now()-interval '15 minutes';

  return query
  with picked as (
    select e.id
      from public.slg_app_email_events e
     where e.status in ('queued','failed')
       and e.next_attempt_at <= now()
       and e.attempt_count < 3
     order by e.scheduled_at,e.created_at
     for update skip locked
     limit greatest(1,least(coalesce(p_limit,25),100))
  )
  update public.slg_app_email_events e
     set status='sending',attempt_count=e.attempt_count+1,locked_at=now(),last_error=null
    from picked where e.id=picked.id
  returning e.*;
end;
$$;
revoke all on function public.slg_claim_app_email_events(integer) from public, anon, authenticated;
grant execute on function public.slg_claim_app_email_events(integer) to service_role;

do $$
declare j record;
begin
  if not exists (select 1 from vault.secrets where name='slg_app_email_make_webhook') then
    perform vault.create_secret(
      'https://hook.us2.make.com/847nsn2hrmafg5sjjnl8fe5eb7ni9yn9',
      'slg_app_email_make_webhook',
      'Private Make webhook for Self Love Gym free app welcome and follow-up email delivery'
    );
  end if;
  if not exists (select 1 from vault.secrets where name='slg_app_email_worker_token') then
    perform vault.create_secret(
      encode(gen_random_bytes(32),'hex'),
      'slg_app_email_worker_token',
      'Private bearer token for the Self Love Gym free app email queue worker'
    );
  end if;
  for j in select jobid from cron.job where jobname='slg-app-email-automation-every-2-minutes' loop
    perform cron.unschedule(j.jobid);
  end loop;
  perform cron.schedule(
    'slg-app-email-automation-every-2-minutes',
    '*/2 * * * *',
    $job$
      select net.http_post(
        url := 'https://atrkarecooxkzmpkxrdu.supabase.co/functions/v1/slg-app-email-worker',
        headers := jsonb_build_object(
          'Content-Type','application/json',
          'x-slg-app-email-token',(select decrypted_secret from vault.decrypted_secrets where name='slg_app_email_worker_token')
        ),
        body := jsonb_build_object('trigger','pg_cron'),
        timeout_milliseconds := 20000
      );
    $job$
  );
end $$;