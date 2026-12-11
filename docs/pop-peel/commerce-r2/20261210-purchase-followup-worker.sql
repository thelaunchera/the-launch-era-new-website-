begin;

create or replace function public.pp_claim_purchase_followup()
returns table(id uuid, order_id uuid, step text, recipient_email text, locale text)
language sql security definer
set search_path = pg_catalog, public, pg_temp
as $$
  with candidate as (
    select j.id, exists (
      select 1
      from public.orders o
      cross join lateral (
        select a.payment_confirmed_at, a.access_revoked_at, a.checkout_email
        from public.shop_checkout_attempts a
        where a.order_id = o.id
        order by a.created_at desc
        limit 1
      ) a
      where o.id = j.order_id
        and o.status in ('paid', 'fulfilled') and o.is_test = false
        and a.payment_confirmed_at is not null and a.access_revoked_at is null
        and lower(trim(a.checkout_email)) = lower(trim(j.recipient_email))
        and j.step in ('day1', 'day3', 'day7') and j.locale in ('en', 'es')
    ) eligible
    from public.shop_purchase_followup_jobs j
    where j.status = 'queued' and j.due_at <= now()
      and exists (
        select 1 from public.studio_settings s
        where s.key = 'pop_peel_purchase_followups'
          and s.value @> '{"send_enabled": true, "status": "active"}'
      )
    order by j.due_at, j.id
    limit 1
    for update of j skip locked
  ), claimed as (
    update public.shop_purchase_followup_jobs j
    set status = case when c.eligible then 'sending' else 'skipped' end,
        attempts = j.attempts + case when c.eligible then 1 else 0 end,
        reason = case when c.eligible then null else 'order_not_eligible' end
    from candidate c where j.id = c.id
    returning j.*
  )
  select j.id, j.order_id, j.step::text, j.recipient_email::text, j.locale::text
  from claimed j where j.status = 'sending';
$$;

create or replace function public.pp_finish_purchase_followup(p_id uuid, p_provider_id text)
returns boolean
language sql security definer
set search_path = pg_catalog, public, pg_temp
as $$
  with updated as (
    update public.shop_purchase_followup_jobs j
    set status = case when p_provider_id is null then 'review' else 'sent' end,
        provider_id = p_provider_id,
        sent_at = case when p_provider_id is not null then now() end,
        reason = case when p_provider_id is null then 'provider_confirmation_required' end
    where j.id = p_id and j.status = 'sending'
      and (p_provider_id is null or p_provider_id ~ '^[A-Za-z0-9_-]{8,128}$')
    returning 1
  )
  select exists (select 1 from updated);
$$;

revoke all on function public.pp_claim_purchase_followup() from public;
revoke all on function public.pp_finish_purchase_followup(uuid,text) from public;
grant execute on function public.pp_claim_purchase_followup() to pp_worker;
grant execute on function public.pp_finish_purchase_followup(uuid,text) to pp_worker;

commit;
