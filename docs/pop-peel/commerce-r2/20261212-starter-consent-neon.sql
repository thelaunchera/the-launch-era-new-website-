-- Starter pack migration. Registration writer is dormant until consent cutover.
begin;
create or replace function public.pp_starter_assets()
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',c.public_id,'title',c.title,'key',r.r2_key,'size',r.source_bytes) order by c.public_id),'[]'::jsonb)
 from public.shop_freebie_members m join public.shop_catalog c using(public_id)
 join public.pop_peel_r2_objects r on r.object_path=c.storage_path and r.bucket_id='pop-peel-originals'
 where c.public_id in ('fitness-freebie-cardio','fitness-freebie-lunge','fitness-freebie-pilates','fitness-freebie-strength','fitness-freebie-yoga') and c.original_verified and c.sale_enabled and c.published
 and r.status='verified' and r.verified_at is not null and r.source_bytes>33 and r.mime_type='image/png' and r.sha256~'^[a-f0-9]{64}$'
 and r.r2_key='originals/catalog/'||c.public_id||'.png'
$$;
create or replace function public.pp_starter_register(p_email text,p_language text,p_consent boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare s record;
begin
 if not coalesce((public.pp_marketing_ready()->>'enabled')::boolean,false) then return jsonb_build_object('ready',false); end if;
 if p_email is null or length(p_email)>254 or p_email<>lower(trim(p_email)) or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or p_language is null or p_language not in ('es','en') or p_consent is null then return jsonb_build_object('ready',false);end if;
 if not p_consent then return jsonb_build_object('ready',true,'subscription_recorded',false);end if;
 perform pg_advisory_xact_lock(hashtextextended(p_email,821003127));
 if exists(select 1 from public.shop_subscribers where lower(trim(email))=p_email and unsubscribed_at is not null) then return jsonb_build_object('ready',true,'subscription_recorded',false);end if;
 select * into s from public.shop_subscribers where lower(trim(email))=p_email order by consent_at desc,id limit 1;
 if not found then insert into public.shop_subscribers(email,language,source) values(p_email,p_language,'starter-freebie') on conflict(email) do nothing;end if;
 return jsonb_build_object('ready',true,'subscription_recorded',true);
end $$;
create or replace function public.pp_starter_link(p_token text,p_confirm boolean)
returns boolean language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare v_id uuid; expected text; s record;
begin
 if p_token is null or p_confirm is null or p_token !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[A-Za-z0-9_-]{43}$' then return false;end if;
 v_id:=split_part(p_token,'.',1)::uuid;
 expected:=public.pp_marketing_token(v_id,'access');
 if expected is null or extensions.digest(expected,'sha256')<>extensions.digest(p_token,'sha256') then return false;end if;
 select * into s from public.shop_subscribers where id=v_id and source='starter-freebie' for update;
 if not found then return false;end if;
 if s.email_verified_at is not null then return true;end if;
 if not p_confirm or s.unsubscribed_at is not null or not coalesce((public.pp_marketing_ready()->>'enabled')::boolean,false) then return false;end if;
 update public.shop_subscribers set email_verified_at=now() where id=v_id;
 insert into public.shop_email_jobs(subscriber_id,step,due_at)
 select v_id,d.step,now()+d.days*interval '1 day' from (values ('day1',1),('day3',3),('day6',6),('day10',10)) d(step,days) on conflict(subscriber_id,step) do nothing;
 return true;
end $$;
revoke all on function public.pp_starter_assets(),public.pp_starter_register(text,text,boolean),public.pp_starter_link(text,boolean) from public;
grant execute on function public.pp_starter_assets(),public.pp_starter_register(text,text,boolean),public.pp_starter_link(text,boolean) to pp_worker;
commit;
