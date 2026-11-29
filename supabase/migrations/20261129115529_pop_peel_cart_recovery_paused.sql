-- REVIEW ONLY: deploy via reviewed migration, not from the browser.
-- Server-only PostgREST tables; no anon/authenticated grants or policies.
begin;
create table if not exists public.shop_recovery_config (
 id boolean primary key default true check(id),
 enabled boolean not null default false,
 reminders_enabled boolean not null default false
);
alter table public.shop_recovery_config enable row level security;
revoke all on public.shop_recovery_config from public,anon,authenticated;
grant select,update on public.shop_recovery_config to service_role;
insert into public.shop_recovery_config(id) values(true) on conflict(id) do nothing;
create table if not exists public.shop_recovery_carts (
 id uuid primary key default gen_random_uuid(),
 revision bigint not null default 1 check(revision>0),
 buyer_email text not null check(length(buyer_email) between 3 and 254),
 ip_digest text not null,
 locale text not null check(locale in ('en','es')),
 consent_at timestamptz not null default now(),
 verified_at timestamptz,
 unsubscribed_at timestamptz,
 selection_ciphertext text not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '7 days',
 checkout_request_id uuid unique,
 closed_at timestamptz,
 verification_provider_id text unique,
 verification_state text not null default 'pending' check(verification_state in ('pending','accepted','needs_review')),
 check(expires_at>created_at)
);
alter table public.shop_recovery_carts enable row level security;
revoke all on public.shop_recovery_carts from public, anon, authenticated;
grant select,insert,update,delete on public.shop_recovery_carts to service_role;
create index if not exists shop_recovery_email_created_idx on public.shop_recovery_carts(buyer_email,created_at desc);
create index if not exists shop_recovery_ip_created_idx on public.shop_recovery_carts(ip_digest,created_at desc);
create table if not exists public.shop_recovery_outbox (
 cart_id uuid not null references public.shop_recovery_carts(id) on delete cascade,
 revision bigint not null,
 step smallint not null check(step between 1 and 3),
 state text not null default 'queued' check(state in ('queued','claimed','accepted','delivered','suppressed','needs_review','cancelled')),
 due_at timestamptz not null,
 claimed_at timestamptz,
 provider_id text unique,
 accepted_at timestamptz,
 delivered_at timestamptz,
 primary key(cart_id,revision,step)
);
alter table public.shop_recovery_outbox enable row level security;
revoke all on public.shop_recovery_outbox from public, anon, authenticated;
grant select,insert,update,delete on public.shop_recovery_outbox to service_role;
create index if not exists shop_recovery_due_idx on public.shop_recovery_outbox(due_at) where state='queued';
-- Rate checks and creation in a single transaction. Limits include failed attempts.
create or replace function public.shop_recovery_create(p_id uuid,p_email text,p_ip text,p_locale text,p_ciphertext text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(72062119);
 if exists(select 1 from public.shop_recovery_carts where id=p_id) then return false; end if;
 if (select count(*) from public.shop_recovery_carts where created_at>now()-interval '1 hour')>=50
 or (select count(*) from public.shop_recovery_carts where ip_digest=p_ip and created_at>now()-interval '1 hour')>=4
 or exists(select 1 from public.shop_recovery_carts where buyer_email=p_email and (created_at>now()-interval '1 hour' or unsubscribed_at is not null))
 or exists(select 1 from public.shop_subscribers where lower(trim(email))=p_email and unsubscribed_at is not null)
 then return false; end if;
 insert into public.shop_recovery_carts(id,buyer_email,ip_digest,locale,selection_ciphertext) values(p_id,p_email,p_ip,p_locale,p_ciphertext);
 return true;
end; $$;
revoke all on function public.shop_recovery_create(uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.shop_recovery_create(uuid,text,text,text,text) to service_role;
-- Confirmation is atomic, one-time and schedules the three outbox steps only once.
create or replace function public.shop_recovery_confirm(p_id uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare c public.shop_recovery_carts%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(72062119);
 update public.shop_recovery_carts set verified_at=now()
 where id=p_id and verified_at is null and verification_state='accepted'
 and closed_at is null and unsubscribed_at is null and expires_at>now()
 returning * into c;
 if not found then return false; end if;
 -- Only one verified, active saved cart per buyer.
 update public.shop_recovery_carts set closed_at=now()
 where buyer_email=c.buyer_email and id<>c.id and verified_at is not null and closed_at is null;
 insert into public.shop_recovery_outbox(cart_id,revision,step,due_at)
 select c.id,c.revision,s,greatest(c.updated_at + make_interval(hours=>h),now()) from (values(1,1),(2,24),(3,72)) v(s,h);
 return true;
end; $$;
revoke all on function public.shop_recovery_confirm(uuid) from public,anon,authenticated;
grant execute on function public.shop_recovery_confirm(uuid) to service_role;
-- Claim one row at a time; ambiguous provider responses stay in needs_review.
create or replace function public.shop_recovery_claim()
returns setof public.shop_recovery_outbox language sql security invoker set search_path='' as $$
 update public.shop_recovery_outbox o set state='claimed',claimed_at=now()
 from (select q.cart_id,q.revision,q.step from public.shop_recovery_outbox q
 join public.shop_recovery_carts c on c.id=q.cart_id and c.revision=q.revision
 where q.state='queued' and q.due_at<=now() and c.verified_at is not null
 and c.closed_at is null and c.unsubscribed_at is null and c.expires_at>now()
 and (q.step=1 or exists(select 1 from public.shop_recovery_outbox previous
 where previous.cart_id=q.cart_id and previous.revision=q.revision and previous.step=q.step-1
 and previous.state in ('accepted','delivered') and previous.accepted_at<=now()-make_interval(hours=>case q.step when 2 then 23 else 48 end)))
 order by q.due_at limit 1 for update of q skip locked) due
 where o.cart_id=due.cart_id and o.revision=due.revision and o.step=due.step
 returning o.*;
$$;
revoke all on function public.shop_recovery_claim() from public,anon,authenticated;
grant execute on function public.shop_recovery_claim() to service_role;
-- No sensitive buyer identity, message, token or private asset returned to Studio.
create or replace function public.shop_recovery_summary()
returns jsonb language sql security invoker set search_path='' as $$
 select jsonb_build_object(
 'saved',(select count(*) from public.shop_recovery_carts where created_at>now()-interval '30 days'),
 'verified',(select count(*) from public.shop_recovery_carts where verified_at is not null and created_at>now()-interval '30 days'),
 'queued',(select count(*) from public.shop_recovery_outbox where state='queued'),
 'accepted',(select count(*) from public.shop_recovery_outbox where state in ('accepted','delivered') and accepted_at>now()-interval '30 days'),
 'needs_review',(select count(*) from public.shop_recovery_outbox where state in ('needs_review','claimed')),
 'recovered',(select count(distinct o.id) from public.shop_recovery_carts c join public.shop_checkout_attempts a on a.checkout_request_id=c.checkout_request_id join public.orders o on o.id=a.order_id where o.is_test=false and o.status in ('paid','fulfilled') and a.payment_confirmed_at>now()-interval '30 days' and exists(select 1 from public.shop_recovery_outbox j where j.cart_id=c.id and j.accepted_at<a.payment_confirmed_at)),
 'recovered_total_cents',(select coalesce(sum(o.total_cents),0) from public.orders o where o.is_test=false and o.status in ('paid','fulfilled') and exists(select 1 from public.shop_recovery_carts c join public.shop_checkout_attempts a on a.checkout_request_id=c.checkout_request_id where a.order_id=o.id and a.payment_confirmed_at>now()-interval '30 days' and exists(select 1 from public.shop_recovery_outbox j where j.cart_id=c.id and j.accepted_at<a.payment_confirmed_at)))
 );
$$;
revoke all on function public.shop_recovery_summary() from public,anon,authenticated;
grant execute on function public.shop_recovery_summary() to service_role;
commit;
-- No cron here: activation requires verified sender/address, suppression handling,
-- provider/payment fixtures and a tested checkout correlation contract.
