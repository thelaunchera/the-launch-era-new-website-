-- Pop & Peel Studio: dispatch owner-approved Instagram posts to the Notion calendar.
-- The Studio writes an idempotent row to pp_metricool_approval_queue. This trigger
-- forwards only newly inserted Pop & Peel approvals to the private Make webhook.
-- The webhook URL is stored encrypted in Supabase Vault, never in the public repo.

alter table public.pp_metricool_approval_queue
  add column if not exists notion_sync_status text not null default 'pending',
  add column if not exists notion_sync_request_id bigint,
  add column if not exists notion_sync_error text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'pp_metricool_approval_queue_notion_sync_status_check'
      and conrelid = 'public.pp_metricool_approval_queue'::regclass
  ) then
    alter table public.pp_metricool_approval_queue
      add constraint pp_metricool_approval_queue_notion_sync_status_check
      check (notion_sync_status = any (array['pending'::text, 'queued'::text, 'failed'::text]));
  end if;
end
$$;

create or replace function public.pp_dispatch_metricool_approval_to_notion()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, vault, net
as $$
declare
  v_webhook_url text;
  v_page_id text;
  v_request_id bigint;
begin
  if new.brand_key <> 'pop_and_peel' or new.status <> 'pending_review' then
    return new;
  end if;

  v_page_id := regexp_replace(split_part(new.source_url, '?', 1), '^.*/p/', '');
  if v_page_id !~ '^[0-9a-fA-F-]{32,36}$' then
    update public.pp_metricool_approval_queue
       set notion_sync_status = 'failed',
           notion_sync_error = 'The source URL does not contain a valid Notion page ID.'
     where id = new.id;
    return new;
  end if;

  select decrypted_secret
    into v_webhook_url
    from vault.decrypted_secrets
   where name = 'pp_studio_approval_make_webhook'
   limit 1;

  if coalesce(v_webhook_url, '') = '' then
    raise exception 'The Pop & Peel approval webhook is not configured in Vault.';
  end if;

  select net.http_post(
    url := v_webhook_url,
    body := jsonb_build_object(
      'event', 'pop_peel_post_approved',
      'brand_key', new.brand_key,
      'page_id', v_page_id,
      'source_url', new.source_url,
      'queue_id', new.id::text,
      'title', new.title,
      'status', new.status
    ),
    headers := jsonb_build_object('Content-Type', 'application/json'),
    timeout_milliseconds := 10000
  )
  into v_request_id;

  update public.pp_metricool_approval_queue
     set notion_sync_status = 'queued',
         notion_sync_request_id = v_request_id,
         notion_sync_error = null
   where id = new.id;

  return new;
exception when others then
  update public.pp_metricool_approval_queue
     set notion_sync_status = 'failed',
         notion_sync_error = left(sqlerrm, 500)
   where id = new.id;
  return new;
end;
$$;

revoke all on function public.pp_dispatch_metricool_approval_to_notion() from public, anon, authenticated;

create trigger pp_metricool_approval_notion_dispatch_after_insert
after insert on public.pp_metricool_approval_queue
for each row
execute function public.pp_dispatch_metricool_approval_to_notion();
