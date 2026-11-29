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
    or (coalesce(c->>'id','') <> 'vintage-new-personal-cover' and coalesce(c->>'id','') not in ('birthday','coffee','thanks','love','proud','holiday','cherries','ribbon','disco','letter','hug','mistletoe') and not (coalesce(c->>'id','') in ('vintage-birthday','vintage-love','vintage-coffee','vintage-thanks','vintage-bloom','vintage-celebration','vintage-merci','vintage-mindful','vintage-swans','vintage-sweet') and public.shop_vintage_card_assets_ready()) and not exists (select 1 from jsonb_array_elements(public.shop_card_club_new_ready()) r where r->>'id'=c->>'id' and r->>'lang'=c->>'lang'))
    or coalesce(c->>'format','') not in ('digital','print','animated')
    or coalesce(c->>'lang','') not in ('en','es')
    or coalesce(c->>'bg','') !~ '^(original|rose|butter|sage|lavender|blue|berry|ivory)(~(rose|ivory|sage|lavender|blue|berry|black)~(rose|gold|silver|berry|black))?$'
    or jsonb_typeof(c->'to') is distinct from 'string' or jsonb_typeof(c->'from') is distinct from 'string' or jsonb_typeof(c->'message') is distinct from 'string'
    or length(c->>'to')>120 or length(c->>'from')>120 or length(c->>'message')>6000 then raise exception 'Invalid card customization'; end if;
  if c->>'id'='vintage-new-personal-cover' and c->>'extras_ref' is null then raise exception 'Private cover required'; end if;
 if c->>'extras_ref' is not null then
 
 if not exists (select 1 from public.shop_card_extras_drafts dr where dr.ref::text=(c->>'extras_ref') and dr.card_key::text=(c->>'key') and dr.ready and ((c->>'format')='animated' or (dr.settings->'frontOnly'='true'::jsonb and jsonb_typeof(dr.settings->'frontText')='object' and (length(btrim(coalesce(dr.settings->'frontText'->>'text',''))) between 1 and 240 or c->>'id'='vintage-new-personal-cover') and dr.audio_bytes=0 and dr.photo_bytes=0 and (dr.settings - 'frontOnly' - 'frontText' - 'coverRef')='{}'::jsonb)) and ((c->>'id'='vintage-new-personal-cover') = (dr.settings ? 'coverRef'))
 and (not (dr.settings ? 'coverRef') or exists(
 select 1 from public.shop_card_extras_drafts cv join storage.objects co on co.bucket_id='pop-peel-card-delivery' and co.name=('photo/'||cv.ref::text)
 where cv.ref::text=dr.settings->>'coverRef' and cv.card_key=dr.card_key and not cv.ready
 and cv.settings->'coverDraftOnly'='true'::jsonb and cv.settings->'coverReady'='true'::jsonb
 and cv.photo_bytes between 128 and 360000 and cv.photo_mime='image/jpeg' and (co.metadata->>'size')=cv.photo_bytes::text and (co.metadata->>'mimetype')=cv.photo_mime
 )) and (dr.audio_bytes=0 or exists(select 1 from storage.objects ob where ob.bucket_id='pop-peel-card-delivery' and ob.name=('audio/'||dr.ref::text) and (ob.metadata->>'size')=dr.audio_bytes::text and (ob.metadata->>'mimetype')=dr.audio_mime))) then raise exception 'Card personalization unavailable'; end if;
 end if;
 cents:=(cfg->'prices'->>(c->>'format'))::integer;
  if cents is null or cents<1 or cents>1000000 then raise exception 'Card price unavailable'; end if;
  keys:=array_append(keys,c->>'key'); total:=total+cents;
  normalized:=normalized||jsonb_build_array(jsonb_build_object('key',c->>'key','id',c->>'id','format',c->>'format','lang',c->>'lang','bg',c->>'bg','to',c->>'to','from',c->>'from','message',c->>'message','price_cents',cents,'extras_ref',c->>'extras_ref'));
  lines:=lines||jsonb_build_array(jsonb_build_object('name','Pop & Peel greeting card - '||(c->>'format'),'amount',cents));
 end loop;
 return jsonb_build_object('total',total,'cards',normalized,'lines',lines);
end $function$

