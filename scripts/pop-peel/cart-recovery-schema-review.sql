-- REVIEW ONLY: do not apply until QA, security review, and checkout integration.
-- Private server-owned storage; never expose this schema in PostgREST.
begin;
create schema if not exists pop_peel_recovery;
revoke all on schema pop_peel_recovery from public, anon, authenticated;
create table if not exists pop_peel_recovery.saved_carts (
 id uuid primary key default gen_random_uuid(),
 revision bigint not null default 1 check(revision>0),
 buyer_email text not null check(length(buyer_email) between 3 and 254),
 locale text not null check(locale in ('en','es')),
 consent_at timestamptz not null,
 email_verified_at timestamptz,
 unsubscribed_at timestamptz,
 selection_ciphertext bytea not null,
 recovery_token_hash text not null unique check(recovery_token_hash ~ '^[a-f0-9]{64}$'),
 verification_token_hash text unique check(verification_token_hash ~ '^[a-f0-9]{64}$'),
 unsubscribe_token_hash text not null unique check(unsubscribe_token_hash ~ '^[a-f0-9]{64}$'),
 updated_at timestamptz not null default now(),
 expires_at timestamptz not null,
 checkout_request_id uuid unique,
 recovered_order_id uuid unique references public.orders(id),
 closed_at timestamptz,
 check(expires_at>updated_at)
);
alter table pop_peel_recovery.saved_carts enable row level security;
create table if not exists pop_peel_recovery.outbox (
 cart_id uuid not null references pop_peel_recovery.saved_carts(id) on delete cascade,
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
alter table pop_peel_recovery.outbox enable row level security;
create index if not exists pp_recovery_due_idx on pop_peel_recovery.outbox(due_at) where state='queued';
revoke all on all tables in schema pop_peel_recovery from public, anon, authenticated;
-- Backend only; no browser key may query these tables.
grant usage on schema pop_peel_recovery to service_role;
grant select,insert,update,delete on all tables in schema pop_peel_recovery to service_role;
commit;
-- Atomic claim pattern for a trusted worker transaction:
-- UPDATE pop_peel_recovery.outbox SET state='claimed', claimed_at=now()
-- WHERE (cart_id,revision,step) IN (SELECT cart_id,revision,step FROM
-- pop_peel_recovery.outbox WHERE state='queued' AND due_at<=now()
-- ORDER BY due_at FOR UPDATE SKIP LOCKED LIMIT 10) RETURNING *;
-- A claimed row is NEVER automatically requeued after an ambiguous provider response.
-- Verify exact live payment and suppression before each delivery. Retain only encrypted
-- snapshots; do not persist original file URLs, raw recipient media, or private tokens.
