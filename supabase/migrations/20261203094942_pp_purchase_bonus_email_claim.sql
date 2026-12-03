
create table if not exists public.pp_purchase_bonus_claim_attempts (
  id uuid primary key default gen_random_uuid(),
  email_fingerprint text not null check (email_fingerprint ~ '^[0-9a-f]{64}$'),
  ip_fingerprint text not null check (ip_fingerprint ~ '^[0-9a-f]{64}$'),
  status text not null default 'processing' check (status in ('processing','accepted','failed','unknown')),
  provider_message_id text,
  attempted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pp_purchase_bonus_claim_email_recent
  on public.pp_purchase_bonus_claim_attempts (email_fingerprint, attempted_at desc);
create index if not exists pp_purchase_bonus_claim_ip_recent
  on public.pp_purchase_bonus_claim_attempts (ip_fingerprint, attempted_at desc);
alter table public.pp_purchase_bonus_claim_attempts enable row level security;
revoke all on table public.pp_purchase_bonus_claim_attempts from public, anon, authenticated;
grant all on table public.pp_purchase_bonus_claim_attempts to service_role;

create or replace function public.pp_claim_purchase_bonus(
  p_email text,
  p_email_fingerprint text,
  p_ip_fingerprint text
) returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_order uuid;
  v_language text;
  v_bonus jsonb;
  v_attempt uuid;
  v_count integer;
  v_last timestamptz;
begin
  if p_email is null
     or p_email <> pg_catalog.lower(pg_catalog.btrim(p_email))
     or pg_catalog.length(p_email) > 254
     or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     or p_email_fingerprint is null
     or p_email_fingerprint !~ '^[0-9a-f]{64}$'
     or p_ip_fingerprint is null
     or p_ip_fingerprint !~ '^[0-9a-f]{64}$' then
    return pg_catalog.jsonb_build_object('status','invalid');
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('pp_purchase_bonus_claim:' || p_email_fingerprint, 0));
  select count(*) into v_count from public.pp_purchase_bonus_claim_attempts a
    where a.email_fingerprint=p_email_fingerprint and a.attempted_at>now()-interval '24 hours';
  if v_count>=3 then return pg_catalog.jsonb_build_object('status','limited'); end if;
  select count(*) into v_count from public.pp_purchase_bonus_claim_attempts a
    where a.ip_fingerprint=p_ip_fingerprint and a.attempted_at>now()-interval '1 hour';
  if v_count>=12 then return pg_catalog.jsonb_build_object('status','limited'); end if;
  select max(a.attempted_at) into v_last from public.pp_purchase_bonus_claim_attempts a
    where a.email_fingerprint=p_email_fingerprint and a.status in ('processing','accepted','unknown');
  if v_last is not null and v_last>now()-interval '5 minutes' then
    return pg_catalog.jsonb_build_object('status','cooldown');
  end if;
  select o.id,case when c.delivery_locale='es' then 'es' else 'en' end
    into v_order,v_language
  from public.orders o
  join public.shop_checkout_attempts c on c.order_id=o.id
  where pg_catalog.lower(pg_catalog.btrim(c.checkout_email))=p_email
    and o.status in ('paid','fulfilled') and o.is_test=false and o.total_cents>0
    and c.payment_confirmed_at is not null and c.access_revoked_at is null
  order by o.created_at desc limit 1;
  if v_order is null then return pg_catalog.jsonb_build_object('status','no_purchase'); end if;
  v_bonus:=public.pp_assign_purchase_bonus(v_order);
  if v_bonus is null or coalesce(v_bonus->>'delivery_url','')='' then
    return pg_catalog.jsonb_build_object('status','no_bonus');
  end if;
  insert into public.pp_purchase_bonus_claim_attempts(email_fingerprint,ip_fingerprint,status)
    values(p_email_fingerprint,p_ip_fingerprint,'processing') returning id into v_attempt;
  return pg_catalog.jsonb_build_object('status','claimed','attempt_id',v_attempt,
    'title',v_bonus->>'title','resource_key',v_bonus->>'resource_key',
    'delivery_url',v_bonus->>'delivery_url','language',v_language);
end
$function$;

create or replace function public.pp_mark_purchase_bonus_claim(
  p_id uuid,p_status text,p_provider_id text default null
) returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if p_status not in ('accepted','failed','unknown')
     or (p_status='accepted' and coalesce(p_provider_id,'')='') then
    raise exception 'Invalid bonus claim status';
  end if;
  update public.pp_purchase_bonus_claim_attempts
    set status=p_status,provider_message_id=coalesce(p_provider_id,provider_message_id),updated_at=now()
    where id=p_id and status='processing';
end
$function$;

revoke all on function public.pp_claim_purchase_bonus(text,text,text) from public, anon, authenticated;
revoke all on function public.pp_mark_purchase_bonus_claim(uuid,text,text) from public, anon, authenticated;
grant execute on function public.pp_claim_purchase_bonus(text,text,text) to service_role;
grant execute on function public.pp_mark_purchase_bonus_claim(uuid,text,text) to service_role;
