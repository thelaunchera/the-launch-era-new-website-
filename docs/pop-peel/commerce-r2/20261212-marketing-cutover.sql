-- Dormant marketing migration on existing Neon; cutover is a distinct verified operator action.
begin;
create or replace function public.pp_marketing_ready()
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select jsonb_build_object('enabled',exists(select 1 from public.studio_settings where key='pp_marketing_cutover' and value @> '{"enabled":true,"legacy_stopped":true,"consent_routes_verified":true}'),
 'signing_ready',exists(select 1 from public.shop_email_worker_config where id and length(signing_secret)>=32),
 'address_ready',exists(select 1 from public.studio_settings where key='pp_marketing_mailing_address' and jsonb_typeof(value)='string' and length(value#>>'{}')>=10),
 'queued',(select count(*) from public.shop_email_jobs where status='queued'),
 'sending',(select count(*) from public.shop_email_jobs where status='sending'),
 'drop_queued',(select count(*) from public.pp_sticker_drop_deliveries where status='queued'),
 'drop_sending',(select count(*) from public.pp_sticker_drop_deliveries where status='sending'))
$$;
create or replace function public.pp_marketing_setting(p_key text)
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select value from public.studio_settings where key=p_key and (p_key in ('pop_peel_email_campaign','pop_peel_promo_email_campaign','pop_peel_sticker_drop_campaign','pop_peel_discount_plans','pp_marketing_mailing_address') or p_key ~ '^pop_peel_(buyer_|creative_|promo_)?email_draft_(0|1|3|6|10|14|18|23|30)_(en|es)$')
$$;
create or replace function public.pp_marketing_token(p_id uuid,p_scope text)
returns text language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select p_id::text||'.'||rtrim(translate(encode(extensions.hmac(convert_to('pop-peel-email-v1:'||p_scope||':'||p_id::text,'UTF8'),convert_to(c.signing_secret,'UTF8'),'sha256'),'base64'),'+/','-_'),'=')
 from public.shop_email_worker_config c where c.id and length(c.signing_secret)>=32 and p_scope in ('access','unsubscribe') and exists(select 1 from public.shop_subscribers where id=p_id)
$$;
create or replace function public.pp_marketing_unsubscribe(p_token text)
returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare v_id uuid; v_email text; expected text;
begin
 if p_token is null or p_token !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[A-Za-z0-9_-]{43}$' then return false; end if;
 v_id:=split_part(p_token,'.',1)::uuid;
 expected:=public.pp_marketing_token(v_id,'unsubscribe');
 if expected is null or extensions.digest(expected,'sha256')<>extensions.digest(p_token,'sha256') then return false; end if;
 select lower(trim(email)) into v_email from public.shop_subscribers where id=v_id;
 if v_email is null then return false; end if;
 update public.shop_subscribers set unsubscribed_at=coalesce(unsubscribed_at,now()) where lower(trim(email))=v_email;
 update public.shop_email_jobs j set status='skipped',reason='unsubscribed' where status='queued' and exists(select 1 from public.shop_subscribers s where s.id=j.subscriber_id and lower(trim(s.email))=v_email);
 update public.pp_sticker_drop_deliveries set status='skipped',reason='unsubscribed' where email_key=v_email and status='queued';
 return true;
end $$;
create or replace function public.pp_marketing_promo_active()
returns boolean language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select exists(select 1 from public.studio_settings where key='pop_peel_promo_email_campaign' and value @> '{"status":"active","send_enabled":true}') and exists(
 select 1 from public.studio_settings s cross join lateral jsonb_array_elements(case when jsonb_typeof(s.value)='array' then s.value else '[]'::jsonb end) p
 where s.key='pop_peel_discount_plans' and p @> '{"code":"PEEL50PLUS","status":"active","voided":false,"scope":"singles_over_50","stackable":false}' and p->>'amount'='20' and p->>'end' is null and p->>'max_uses' is null and p->>'start'<=current_date::text)
$$;
create or replace function public.pp_marketing_reconcile()
returns integer language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare n integer;
begin
 if not coalesce((public.pp_marketing_ready()->>'enabled')::boolean,false) or not public.pp_marketing_promo_active() then return 0; end if;
 insert into public.shop_email_jobs(subscriber_id,step,due_at)
 select j.subscriber_id,d.step,j.sent_at+d.days*interval '1 day'
 from public.shop_email_jobs j join public.shop_subscribers s on s.id=j.subscriber_id
 cross join (values ('promo14',14),('promo18',18),('promo23',23),('promo30',30)) d(step,days)
 where j.step='confirm' and j.status='sent' and j.sent_at>now()-interval '30 days' and j.sent_at+d.days*interval '1 day'>now()
 and s.consent_at is not null and s.unsubscribed_at is null and s.source in ('starter-freebie','creative-freebie','buyer-opt-in')
 and not exists(select 1 from public.shop_subscribers u where lower(trim(u.email))=lower(trim(s.email)) and u.unsubscribed_at is not null)
 on conflict(subscriber_id,step) do nothing;
 get diagnostics n=row_count;return n;
end $$;
create or replace function public.pp_marketing_prepare_drop()
returns uuid language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare ready jsonb;
begin
 ready:=public.pp_marketing_ready();
 if ready->'enabled' is distinct from 'true'::jsonb or ready->'signing_ready' is distinct from 'true'::jsonb or ready->'address_ready' is distinct from 'true'::jsonb then return null; end if;
 return public.pp_prepare_sticker_drop();
end $$;
create or replace function public.pp_marketing_claim(p_kind text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare j record; s record; welcome boolean; promo boolean; eligible boolean; why text; snapshot jsonb; cfg jsonb; ready jsonb;
begin
 ready:=public.pp_marketing_ready();
 if ready->'enabled' is distinct from 'true'::jsonb or ready->'signing_ready' is distinct from 'true'::jsonb or ready->'address_ready' is distinct from 'true'::jsonb then return null; end if;
 if p_kind='sequence' then
  welcome:=exists(select 1 from public.studio_settings where key='pop_peel_email_campaign' and value @> '{"status":"active","send_enabled":true}');
  promo:=public.pp_marketing_promo_active();
  select * into j from public.shop_email_jobs where status='queued' and due_at<=now() and ((welcome and step in ('confirm','day1','day3','day6','day10')) or (promo and step in ('promo14','promo18','promo23','promo30'))) order by due_at,id limit 1 for update skip locked;
 elsif p_kind='drop' then
  select value into cfg from public.studio_settings where key='pop_peel_sticker_drop_campaign';
  if not coalesce(cfg @> '{"status":"active","send_enabled":true}',false) then return null; end if;
  select d.* into j from public.pp_sticker_drop_deliveries d where d.status='queued' order by edition_id,id limit 1 for update skip locked;
 else return null;
 end if;
 if not found then return null; end if;
 select * into s from public.shop_subscribers where id=j.subscriber_id;
 eligible:=found and s.consent_at is not null and s.unsubscribed_at is null and s.source in ('starter-freebie','creative-freebie','buyer-opt-in') and s.language in ('en','es') and length(trim(s.email))>0 and not exists(select 1 from public.shop_subscribers u where lower(trim(u.email))=lower(trim(s.email)) and u.unsubscribed_at is not null);
 why:='not_eligible';
 if p_kind='sequence' then
  if eligible and j.step<>'confirm' and not exists(select 1 from public.shop_email_jobs w where w.subscriber_id=j.subscriber_id and w.step='confirm' and w.status='sent') then eligible:=false;why:='welcome_not_sent'; end if;
  if eligible and j.step like 'promo%' and j.due_at<now()-interval '1 day' then eligible:=false;why:='promo_expired'; end if;
  update public.shop_email_jobs set status=case when eligible then 'sending' else 'skipped' end,reason=case when eligible then null else why end where id=j.id;
 else
  if eligible and lower(trim(s.email)) is distinct from j.email_key then eligible:=false; end if;
  select template into snapshot from public.pp_sticker_drop_editions where id=j.edition_id;
  if snapshot is null then eligible:=false;why:='missing_snapshot';end if;
  update public.pp_sticker_drop_deliveries set status=case when eligible then 'sending' else 'skipped' end,reason=case when eligible then null else why end,claimed_at=case when eligible then now() else null end where id=j.id;
 end if;
 if not eligible then return jsonb_build_object('skipped',true); end if;
 return jsonb_build_object('id',j.id,'subscriber_id',s.id,'email',s.email,'language',s.language,'source',s.source,'step',case when p_kind='drop' then 'sticker_drop' else to_jsonb(j)->>'step' end,'snapshot',snapshot,'kind',p_kind);
end $$;
create or replace function public.pp_marketing_authorize(p_id uuid,p_kind text)
returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare s_id uuid; v_step text; cfg jsonb;
begin
 if not coalesce((public.pp_marketing_ready()->>'enabled')::boolean,false) then return false; end if;
 if p_kind='sequence' then
  select subscriber_id,step into s_id,v_step from public.shop_email_jobs where id=p_id and status='sending';
  if not found then return false;end if;
  if v_step like 'promo%' then if not public.pp_marketing_promo_active() then return false;end if;
  elsif not exists(select 1 from public.studio_settings where key='pop_peel_email_campaign' and value @> '{"status":"active","send_enabled":true}') then return false;end if;
 elsif p_kind='drop' then
  select subscriber_id into s_id from public.pp_sticker_drop_deliveries where id=p_id and status='sending';
  if not found or not exists(select 1 from public.studio_settings where key='pop_peel_sticker_drop_campaign' and value @> '{"status":"active","send_enabled":true}') then return false;end if;
 else return false;end if;
 return exists(select 1 from public.shop_subscribers s where s.id=s_id and s.consent_at is not null and s.unsubscribed_at is null and s.source in ('starter-freebie','creative-freebie','buyer-opt-in') and not exists(select 1 from public.shop_subscribers u where lower(trim(u.email))=lower(trim(s.email)) and u.unsubscribed_at is not null));
end $$;
create or replace function public.pp_marketing_finish(p_id uuid,p_kind text,p_provider text,p_reason text)
returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare j record; ok boolean;
begin
 if p_provider is not null and p_provider !~ '^[A-Za-z0-9_-]{8,128}$' then return false; end if;
 if p_reason not in ('provider_unconfirmed','not_authorized','template_unavailable','image_unavailable') and p_reason is not null then return false; end if;
 if p_kind='sequence' then
  update public.shop_email_jobs set status=case when p_provider is not null then 'sent' when p_reason='not_authorized' then 'queued' else 'review' end,provider_id=p_provider,sent_at=case when p_provider is not null then now() else null end,reason=case when p_provider is not null then null else coalesce(p_reason,'provider_unconfirmed') end where id=p_id and status='sending' returning * into j;
  ok:=found;
  if ok and p_provider is not null and j.step='confirm' then
   insert into public.shop_email_jobs(subscriber_id,step,due_at)
   select j.subscriber_id,d.step,now()+d.days*interval '1 day' from (values ('day1',1),('day3',3),('day6',6),('day10',10),('promo14',14),('promo18',18),('promo23',23),('promo30',30)) d(step,days)
   where (d.days<14 or public.pp_marketing_promo_active()) and exists(select 1 from public.shop_subscribers s where s.id=j.subscriber_id and s.unsubscribed_at is null and s.consent_at is not null)
   on conflict(subscriber_id,step) do nothing;
  end if;
  return ok;
 elsif p_kind='drop' then
  update public.pp_sticker_drop_deliveries set status=case when p_provider is not null then 'sent' when p_reason='not_authorized' then 'queued' else 'review' end,provider_id=p_provider,sent_at=case when p_provider is not null then now() else null end,reason=case when p_provider is not null then null else coalesce(p_reason,'provider_unconfirmed') end where id=p_id and status='sending';
  return found;
 end if;
 return false;
end $$;
-- Only Worker role; never expose signer or the queue to browser users.
revoke all on function public.pp_marketing_ready(),public.pp_marketing_setting(text),public.pp_marketing_token(uuid,text),public.pp_marketing_unsubscribe(text),public.pp_marketing_promo_active(),public.pp_marketing_reconcile(),public.pp_marketing_prepare_drop(),public.pp_marketing_claim(text),public.pp_marketing_authorize(uuid,text),public.pp_marketing_finish(uuid,text,text,text) from public;
grant execute on function public.pp_marketing_ready(),public.pp_marketing_setting(text),public.pp_marketing_token(uuid,text),public.pp_marketing_unsubscribe(text),public.pp_marketing_promo_active(),public.pp_marketing_reconcile(),public.pp_marketing_prepare_drop(),public.pp_marketing_claim(text),public.pp_marketing_authorize(uuid,text),public.pp_marketing_finish(uuid,text,text,text) to pp_worker;
commit;
