-- Include the sticker-drop campaign queue in the existing Pop & Peel email worker.
-- The worker itself gates sticker-drop processing on the Studio's active/send_enabled flags,
-- validates the saved artwork and bilingual template, and enforces the seven-day edition lock.
do $$
declare
  existing record;
begin
  for existing in
    select jobid from cron.job where jobname='pop-peel-email-worker'
  loop
    perform cron.unschedule(existing.jobid);
  end loop;
end $$;

select cron.schedule(
  'pop-peel-email-worker',
  '*/15 * * * *',
  $job$
    select net.http_post(
      url:='https://ulmjngflopipcradglno.supabase.co/functions/v1/pop-peel-email',
      headers:=jsonb_build_object('Content-Type','application/json','x-pop-peel-worker',w.scheduler_token),
      body:='{"action":"scheduled_run"}'::jsonb,
      timeout_milliseconds:=60000
    )
    from public.shop_email_worker_config w
    where w.id=true
      and (
        exists (
          select 1 from public.studio_settings c
          where c.key='pop_peel_email_campaign'
            and c.value->>'send_enabled'='true'
            and c.value->>'status'='active'
            and exists (
              select 1 from public.shop_email_jobs j
              where j.status='queued' and j.due_at<=now()
            )
        )
        or exists (
          select 1 from public.studio_settings d
          where d.key='pop_peel_sticker_drop_campaign'
            and d.value->>'send_enabled'='true'
            and d.value->>'status'='active'
            and exists (
              select 1 from public.shop_subscribers s
              where s.consent_at is not null
                and s.unsubscribed_at is null
                and s.source in ('starter-freebie','creative-freebie','buyer-opt-in')
                and length(trim(s.email))>0
                and not exists (
                  select 1 from public.shop_subscribers u
                  where lower(trim(u.email))=lower(trim(s.email))
                    and u.unsubscribed_at is not null
                )
            )
            and (
              exists (
                select 1 from public.pp_sticker_drop_deliveries q
                where q.status='queued'
              )
              or exists (
                select 1
                from public.pp_sticker_drop_publications p
                join public.shop_catalog c using(public_id)
                where not p.historical
                  and c.published
                  and c.sale_enabled
                  and c.original_verified
                  and c.review_state='qualified'
                  and c.preview_qa in ('passed','legacy')
                  and p.first_published_at <= (d.value->>'updated_at')::timestamptz
                  and not exists (
                    select 1 from public.pp_sticker_drop_editions e
                    where p.public_id=any(e.public_ids)
                  )
              )
            )
        )
      );
  $job$
);
