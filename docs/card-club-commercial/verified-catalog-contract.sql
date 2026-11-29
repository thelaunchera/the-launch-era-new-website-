-- Commercial readiness contract, staged only. Run after paid readers are deployed and tested.
begin;
create or replace function public.shop_card_club_new_ready()
returns jsonb language sql stable
set search_path to public, storage, pg_temp
as $function$
select coalesce(jsonb_agg(jsonb_build_object('id',a.design_id,'lang',a.language) order by a.design_id,a.language),'[]'::jsonb)
from (values
  ('vintage-new-baby-miracle-01','en'),
  ('vintage-new-baby-shower-teddy','en'),
  ('vintage-new-birthday-gold-cake','en'),
  ('vintage-new-graduation-navy','es'),
  ('vintage-new-graduation-next-chapter','en'),
  ('vintage-new-housewarming-navy','en'),
  ('vintage-new-mothers-day-01','en'),
  ('vintage-new-mothers-day-02','en'),
  ('vintage-new-mothers-day-03','en'),
  ('vintage-new-thank-you-teacup','en'),
  ('vintage-new-wedding-anniversary-gold','es'),
  ('vintage-new-royal-te-amo','es'),
  ('vintage-new-royal-princess','en'),
  ('vintage-new-royal-king','en'),
  ('vintage-new-royal-queen','en'),
  ('vintage-new-royal-birthday','en'),
  ('vintage-new-royal-make-a-wish','en'),
  ('vintage-new-royal-anniversary','en'),
  ('vintage-new-royal-with-love','en'),
  ('vintage-new-royal-gracias','es'),
  ('vintage-new-royal-con-amor','es'),
  ('vintage-new-royal-muchas-felicidades','es'),
  ('vintage-new-royal-feliz-aniversario','es'),
  ('vintage-new-royal-feliz-cumpleanos','es'),
  ('vintage-new-royal-graduacion-burgundy','es'),
  ('vintage-new-royal-dia-de-las-madres','es'),
  ('vintage-new-invitation-graduation-navy','en'),
  ('vintage-new-invitation-birthday-blush','en'),
  ('vintage-new-invitation-baby-vintage','en'),
  ('vintage-new-graduation-congratulations-gold','en'),
  ('vintage-new-invitation-wedding-lilies','en'),
  ('vintage-new-invitation-baby-pink','en'),
  ('vintage-new-invitation-housewarming-terracotta','en'),
  ('vintage-new-anniversary-romantic-terracotta','en'),
  ('vintage-new-invitation-birthday-floral','en'),
  ('vintage-new-invitation-quinceanera-lavender','en'),
  ('vintage-new-invitation-botanical-terracotta','en'),
  ('vintage-new-invitation-lavender-garden','en'),
  ('vintage-new-invitation-peony-blush','en'),
  ('vintage-new-invitation-spring-wildflowers','en')
) approved(id,lang)
join public.shop_vintage_card_artwork a on a.design_id=approved.id and a.language=approved.lang
join storage.objects o on o.bucket_id='pop-peel-card-delivery' and o.name=a.object_path
where a.verified_at is not null and a.verified_sha256 ~ '^[a-f0-9]{64}$'
and a.object_path='vintage/'||a.language||'/'||substring(a.design_id from 9)||'.jpg'
and a.expected_bytes between 10000 and 20971520
and o.metadata->>'mimetype'='image/jpeg' and o.metadata->>'size'=a.expected_bytes::text
and exists(select 1 from storage.buckets where id='pop-peel-card-delivery' and public=false);
$function$;
revoke all on function public.shop_card_club_new_ready() from public, anon, authenticated;
grant execute on function public.shop_card_club_new_ready() to service_role;
CREATE OR REPLACE FUNCTION public.shop_quote_cards(p_cards jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare c jsonb; cfg jsonb; cents integer; total integer:=0; normalized jsonb:='[]'; lines jsonb:='[]'; keys text[]:=array[]::text[];
begin
 if p_cards is null then p_cards:='[]'; end if;
 if jsonb_typeof(p_cards)<>'array' then raise exception 'Invalid cards'; end if;
 if jsonb_array_length(p_cards)>100 then raise exception 'Too many cards'; end if;
 select value into cfg from public.studio_settings where key='pop_peel_card_pricing';
 for c in select value from jsonb_array_elements(p_cards) loop
  if jsonb_typeof(c)<>'object' or coalesce(c->>'key','') !~ '^[a-zA-Z0-9-]{1,80}$' or c->>'key'=any(keys)
    or (coalesce(c->>'id','') not in ('birthday','coffee','thanks','love','proud','holiday','cherries','ribbon','disco','letter','hug','mistletoe') and not (coalesce(c->>'id','') in ('vintage-birthday','vintage-love','vintage-coffee','vintage-thanks','vintage-bloom','vintage-celebration','vintage-merci','vintage-mindful','vintage-swans','vintage-sweet') and public.shop_vintage_card_assets_ready()) and not exists (select 1 from jsonb_array_elements(public.shop_card_club_new_ready()) r where r->>'id'=c->>'id' and r->>'lang'=c->>'lang'))
    or coalesce(c->>'format','') not in ('digital','print','animated')
    or coalesce(c->>'lang','') not in ('en','es')
    or coalesce(c->>'bg','') !~ '^(original|rose|butter|sage|lavender|blue|berry|ivory)(~(rose|ivory|sage|lavender|blue|berry|black)~(rose|gold|silver|berry|black))?$'
    or jsonb_typeof(c->'to') is distinct from 'string' or jsonb_typeof(c->'from') is distinct from 'string' or jsonb_typeof(c->'message') is distinct from 'string'
    or length(c->>'to')>120 or length(c->>'from')>120 or length(c->>'message')>6000 then raise exception 'Invalid card customization'; end if;
  if c->>'extras_ref' is not null then
 if (c->>'format') <> 'animated' then raise exception 'Invalid personalization format'; end if;
 if not exists (select 1 from public.shop_card_extras_drafts dr where dr.ref::text=(c->>'extras_ref') and dr.card_key::text=(c->>'key') and dr.ready and (dr.audio_bytes=0 or exists(select 1 from storage.objects ob where ob.bucket_id='pop-peel-card-delivery' and ob.name=('audio/'||dr.ref::text) and (ob.metadata->>'size')=dr.audio_bytes::text and (ob.metadata->>'mimetype')=dr.audio_mime))) then raise exception 'Card personalization unavailable'; end if;
 end if;
 cents:=(cfg->'prices'->>(c->>'format'))::integer;
  if cents is null or cents<1 or cents>1000000 then raise exception 'Card price unavailable'; end if;
  keys:=array_append(keys,c->>'key'); total:=total+cents;
  normalized:=normalized||jsonb_build_array(jsonb_build_object('key',c->>'key','id',c->>'id','format',c->>'format','lang',c->>'lang','bg',c->>'bg','to',c->>'to','from',c->>'from','message',c->>'message','price_cents',cents,'extras_ref',c->>'extras_ref'));
  lines:=lines||jsonb_build_array(jsonb_build_object('name','Pop & Peel greeting card - '||(c->>'format'),'amount',cents));
 end loop;
 return jsonb_build_object('total',total,'cards',normalized,'lines',lines);
end $function$;
revoke all on function public.shop_quote_cards(jsonb) from public, anon, authenticated;
grant execute on function public.shop_quote_cards(jsonb) to service_role;
commit;
