-- Keep one subscriber/resource record and a separate immutable identity per delivery attempt.
create table public.pp_creative_freebie_delivery_attempts(
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null references public.pp_creative_freebie_requests(id) on delete cascade,
 request_fingerprint text not null,
 attempted_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 status text not null check(status in ('queued','processing','accepted','delivered','bounced','failed','unknown')),
 provider_message_id text unique
);
alter table public.pp_creative_freebie_delivery_attempts enable row level security;
revoke all on public.pp_creative_freebie_delivery_attempts from public,anon,authenticated;
grant select,insert,update on public.pp_creative_freebie_delivery_attempts to service_role;
create index pp_cf_attempt_time on public.pp_creative_freebie_delivery_attempts(attempted_at);
create index pp_cf_attempt_fingerprint on public.pp_creative_freebie_delivery_attempts(request_fingerprint,attempted_at);
create index pp_cf_attempt_request on public.pp_creative_freebie_delivery_attempts(request_id,attempted_at desc);
insert into public.pp_creative_freebie_delivery_attempts(id,request_id,request_fingerprint,attempted_at,updated_at,status,provider_message_id)
select id,id,coalesce(request_fingerprint,''),requested_at,updated_at,delivery_status,provider_message_id from public.pp_creative_freebie_requests;
create function public.pp_claim_creative_freebie_v2(p_product text,p_language text,p_email text,p_consent boolean,p_fingerprint text)
returns jsonb language plpgsql set search_path='' as $$
declare r public.pp_creative_freebie_resources%rowtype; q public.pp_creative_freebie_requests%rowtype; a public.pp_creative_freebie_delivery_attempts%rowtype; attempt_id uuid; catalog_size integer; retry_seconds integer; since_last integer;
begin
 if p_product is null or p_product !~ '^[a-z0-9][a-z0-9-]{0,79}$' or p_language is null or p_language not in ('en','es') or p_email is null or length(p_email)>254 or p_email<>lower(trim(p_email)) or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or p_fingerprint is null or p_fingerprint !~ '^[0-9a-f]{64}$' then return jsonb_build_object('status','invalid'); end if;
 select * into r from public.pp_creative_freebie_resources where product=p_product and language=p_language and published and not archived and access_verified and rights_verified and cover_url is not null and email_template_id is not null;
 if not found then return jsonb_build_object('status','unavailable'); end if;
 perform pg_catalog.pg_advisory_xact_lock(160329,42);
 select count(*) into catalog_size from public.pp_creative_freebie_resources where published and not archived and access_verified and rights_verified;
 select * into q from public.pp_creative_freebie_requests where product=p_product and language=p_language and email=p_email;
 if found then
  select * into a from public.pp_creative_freebie_delivery_attempts where request_id=q.id order by attempted_at desc limit 1;
  if found then
   retry_seconds:=case when a.status in ('unknown','processing','queued') then 900 when a.status='bounced' then 86400 else 120 end;
   since_last:=greatest(0,floor(extract(epoch from (now()-a.attempted_at)))::integer);
   if since_last<retry_seconds then return jsonb_build_object('status','cooldown','retry_after',retry_seconds-since_last); end if;
  end if;
  if (select count(*) from public.pp_creative_freebie_delivery_attempts where request_id=q.id and attempted_at>now()-interval '1 hour')>=3 or (select count(*) from public.pp_creative_freebie_delivery_attempts where request_id=q.id and attempted_at>now()-interval '24 hours')>=6 then return jsonb_build_object('status','limited','retry_after',3600); end if;
 end if;
 if (select count(*) from public.pp_creative_freebie_delivery_attempts where attempted_at>now()-interval '1 hour')>=greatest(300,catalog_size+30) or (select count(*) from public.pp_creative_freebie_delivery_attempts where request_fingerprint=p_fingerprint and attempted_at>now()-interval '1 hour')>=greatest(30,catalog_size+10) or (select count(*) from public.pp_creative_freebie_delivery_attempts d join public.pp_creative_freebie_requests s on s.id=d.request_id where s.email=p_email and d.attempted_at>now()-interval '1 hour')>=greatest(20,catalog_size+5) then return jsonb_build_object('status','limited','retry_after',3600); end if;
 if q.id is null then
  insert into public.pp_creative_freebie_requests(product,language,email,marketing_consent,request_fingerprint,delivery_status) values(p_product,p_language,p_email,coalesce(p_consent,false),p_fingerprint,'processing') returning * into q;
 end if;
 insert into public.pp_creative_freebie_delivery_attempts(request_id,request_fingerprint,status) values(q.id,p_fingerprint,'processing') returning id into attempt_id;
 return jsonb_build_object('status','claimed','id',attempt_id,'source_url',r.source_url,'cover_url',r.cover_url,'email_template_id',r.email_template_id,'title',r.title);
end $$;
revoke all on function public.pp_claim_creative_freebie_v2(text,text,text,boolean,text) from public,anon,authenticated;
grant execute on function public.pp_claim_creative_freebie_v2(text,text,text,boolean,text) to service_role;
create function public.pp_mark_creative_freebie_attempt(p_id uuid,p_status text,p_provider_id text default null) returns void language plpgsql set search_path='' as $$
declare a public.pp_creative_freebie_delivery_attempts%rowtype;
begin
 if p_status not in ('accepted','failed','unknown') or (p_status='accepted' and coalesce(p_provider_id,'')='') then raise exception 'Invalid attempt status'; end if;
 update public.pp_creative_freebie_delivery_attempts set status=p_status,updated_at=now(),provider_message_id=coalesce(p_provider_id,provider_message_id) where id=p_id and status='processing' returning * into a;
 if not found then return; end if;
 -- Do not overwrite an earlier accepted delivery with a failed resend.
 update public.pp_creative_freebie_requests q set delivery_status=p_status,updated_at=now(),provider_message_id=coalesce(p_provider_id,q.provider_message_id)
 where q.id=a.request_id and (p_status='accepted' or q.provider_message_id is null) and not exists(select 1 from public.pp_creative_freebie_delivery_attempts n where n.request_id=q.id and n.attempted_at>a.attempted_at);
end $$;
revoke all on function public.pp_mark_creative_freebie_attempt(uuid,text,text) from public,anon,authenticated;
grant execute on function public.pp_mark_creative_freebie_attempt(uuid,text,text) to service_role;
