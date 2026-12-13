-- Production definitions applied 2026-12-13. Test mailbox seeds are managed privately in Neon, never committed.
BEGIN;
create table if not exists public.pp_freebie_test_mailboxes (email text primary key check (email=lower(btrim(email))), created_at timestamptz not null default now());
create table if not exists public.pp_starter_request_limits (id bigint generated always as identity primary key, email text not null, requested_at timestamptz not null default now());
revoke all on public.pp_freebie_test_mailboxes,public.pp_starter_request_limits from public,pp_worker;
alter table public.pp_freebie_test_mailboxes enable row level security;
alter table public.pp_starter_request_limits enable row level security;
create index if not exists pp_starter_request_limits_email_time_idx on public.pp_starter_request_limits(email,requested_at desc);
CREATE OR REPLACE FUNCTION public.shop_request_mini_access(p_email text, p_language text, p_consent boolean, p_hash text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare new_id uuid; owner_test boolean;
begin
 perform pg_advisory_xact_lock(684271903);
 owner_test:=exists(select 1 from public.pp_freebie_test_mailboxes where email=p_email);
 if not owner_test and (select count(*) from public.shop_mini_planner_access where email=p_email and requested_at>now()-interval '24 hours')>=3 then return null; end if;
 if exists(select 1 from public.shop_mini_planner_access where email=p_email and requested_at>now()-(case when owner_test then interval '30 seconds' else interval '10 minutes' end) and delivery_state in ('pending','sent')) then return null; end if;
 if (select count(*) from public.shop_mini_planner_access where requested_at>now()-interval '1 hour')>=100 then return null; end if;
 insert into public.shop_mini_planner_access(email,language,marketing_consent,activation_hash) values(p_email,p_language,p_consent,p_hash) returning id into new_id;
 return new_id;
end;$function$
;
CREATE OR REPLACE FUNCTION public.pp_creative_starter_claim(p_product text, p_language text, p_email text, p_consent boolean, p_fingerprint text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
 resource public.pp_creative_freebie_resources%ROWTYPE;
 request_row public.pp_creative_freebie_requests%ROWTYPE;
 attempt_id uuid;
 normalized_email text:=lower(btrim(p_email));
 recent_attempt public.pp_creative_freebie_delivery_attempts%ROWTYPE;
 owner_test boolean;
BEGIN
 IF p_product IS NULL OR p_product !~ '^[a-z0-9][a-z0-9-]{0,79}$'
    OR p_language NOT IN ('en','es') OR p_email IS NULL OR length(normalized_email)>254
    OR normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    OR p_consent IS NULL OR p_fingerprint IS NULL OR p_fingerprint !~ '^[a-f0-9]{64}$' THEN
  RAISE EXCEPTION 'Invalid claim' USING ERRCODE='22023';
 END IF;
 SELECT * INTO resource FROM public.pp_creative_freebie_resources
 WHERE product=p_product AND language=p_language AND published IS TRUE AND archived IS FALSE
   AND access_verified IS TRUE AND rights_verified IS TRUE AND email_template_id IS NOT NULL;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','unavailable'); END IF;

 owner_test:=exists(select 1 from public.pp_freebie_test_mailboxes where email=normalized_email);
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-creative:'||p_fingerprint,0));
 PERFORM pg_advisory_xact_lock(hashtextextended('pp-creative-email:'||normalized_email||':'||p_product||':'||p_language,0));
 IF (SELECT count(*) FROM public.pp_creative_freebie_delivery_attempts WHERE attempted_at>now()-interval '1 minute')>=60
    OR (SELECT count(*) FROM public.pp_creative_freebie_delivery_attempts WHERE request_fingerprint=p_fingerprint AND attempted_at>now()-interval '10 minutes')>=8
    OR (NOT owner_test AND (SELECT count(*) FROM public.pp_creative_freebie_delivery_attempts a JOIN public.pp_creative_freebie_requests q ON q.id=a.request_id WHERE q.email=normalized_email AND a.attempted_at>now()-interval '1 hour')>=10) THEN
  RETURN jsonb_build_object('status','limited','retry_after',600);
 END IF;

 SELECT * INTO request_row FROM public.pp_creative_freebie_requests
 WHERE product=p_product AND language=p_language AND email=normalized_email FOR UPDATE;
 IF FOUND AND NOT owner_test AND request_row.delivery_status IN ('accepted','delivered') THEN
  IF p_consent IS TRUE AND request_row.marketing_consent IS NOT TRUE THEN
   SELECT * INTO recent_attempt FROM public.pp_creative_freebie_delivery_attempts
   WHERE request_id=request_row.id AND status IN ('accepted','delivered')
   ORDER BY attempted_at DESC,id DESC LIMIT 1 FOR UPDATE;
   IF FOUND THEN
    UPDATE public.pp_creative_freebie_delivery_attempts SET marketing_consent=true,updated_at=clock_timestamp() WHERE id=recent_attempt.id;
    UPDATE public.pp_creative_freebie_requests SET marketing_consent=true,delivery_status=delivery_status,updated_at=clock_timestamp() WHERE id=request_row.id;
   END IF;
  END IF;
  RETURN jsonb_build_object('status','received');
 END IF;
 IF FOUND AND EXISTS(SELECT 1 FROM public.pp_creative_freebie_delivery_attempts WHERE request_id=request_row.id AND status='processing' AND attempted_at>now()-interval '15 minutes') THEN
  RETURN jsonb_build_object('status','cooldown','retry_after',900);
 END IF;
 IF FOUND AND owner_test AND EXISTS(SELECT 1 FROM public.pp_creative_freebie_delivery_attempts WHERE request_id=request_row.id AND attempted_at>now()-interval '30 seconds') THEN
  RETURN jsonb_build_object('status','cooldown','retry_after',30);
 END IF;
 IF FOUND AND NOT owner_test AND (SELECT count(*) FROM public.pp_creative_freebie_delivery_attempts WHERE request_id=request_row.id AND attempted_at>now()-interval '24 hours')>=3 THEN
  RETURN jsonb_build_object('status','limited','retry_after',86400);
 END IF;

 IF NOT FOUND THEN
  INSERT INTO public.pp_creative_freebie_requests(product,language,email,marketing_consent,delivery_status,request_fingerprint)
  VALUES(p_product,p_language,normalized_email,p_consent,'processing',p_fingerprint)
  RETURNING * INTO request_row;
 ELSE
  UPDATE public.pp_creative_freebie_requests SET marketing_consent=marketing_consent OR p_consent,
    delivery_status=case when owner_test and delivery_status in ('accepted','delivered') then delivery_status else 'processing' end,provider_message_id=case when owner_test and delivery_status in ('accepted','delivered') then provider_message_id else NULL end,request_fingerprint=p_fingerprint,updated_at=clock_timestamp()
  WHERE id=request_row.id RETURNING * INTO request_row;
 END IF;
 INSERT INTO public.pp_creative_freebie_delivery_attempts(request_id,request_fingerprint,status,marketing_consent)
 VALUES(request_row.id,p_fingerprint,'processing',p_consent) RETURNING id INTO attempt_id;
 RETURN jsonb_build_object('status','claimed','id',attempt_id,'title',resource.title,
   'source_url',resource.source_url,'cover_url',resource.cover_url,'email_template_id',resource.email_template_id);
END
$function$
;
CREATE OR REPLACE FUNCTION public.pp_starter_register(p_email text, p_language text, p_consent boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
declare s record; owner_test boolean;
begin
 if not coalesce((public.pp_marketing_ready()->>'enabled')::boolean,false) then return jsonb_build_object('ready',false); end if;
 if p_email is null or length(p_email)>254 or p_email<>lower(trim(p_email)) or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or p_language is null or p_language not in ('es','en') or p_consent is null then return jsonb_build_object('ready',false);end if;
 perform pg_advisory_xact_lock(hashtextextended('pp-starter-rate:'||p_email,0));
 owner_test:=exists(select 1 from public.pp_freebie_test_mailboxes where email=p_email);
 if not owner_test and (select count(*) from public.pp_starter_request_limits where email=p_email and requested_at>now()-interval '24 hours')>=3 then return jsonb_build_object('ready',false,'limited',true); end if;
 if owner_test and exists(select 1 from public.pp_starter_request_limits where email=p_email and requested_at>now()-interval '30 seconds') then return jsonb_build_object('ready',false,'limited',true); end if;
 insert into public.pp_starter_request_limits(email) values(p_email);
 if not p_consent then return jsonb_build_object('ready',true,'subscription_recorded',false);end if;
 perform pg_advisory_xact_lock(hashtextextended(p_email,821003127));
 if exists(select 1 from public.shop_subscribers where lower(trim(email))=p_email and unsubscribed_at is not null) then return jsonb_build_object('ready',true,'subscription_recorded',false);end if;
 select * into s from public.shop_subscribers where lower(trim(email))=p_email order by consent_at desc,id limit 1;
 if not found then insert into public.shop_subscribers(email,language,source) values(p_email,p_language,'starter-freebie') on conflict(email) do nothing;end if;
 return jsonb_build_object('ready',true,'subscription_recorded',true);
end $function$
;
COMMIT;
