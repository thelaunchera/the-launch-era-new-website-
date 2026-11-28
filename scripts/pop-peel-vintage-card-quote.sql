-- Backward compatible extension of the existing card customization field. Pricing logic and grants unchanged.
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
    or coalesce(c->>'id','') not in ('birthday','coffee','thanks','love','proud','holiday','cherries','ribbon','disco','letter','hug','mistletoe')
    or coalesce(c->>'format','') not in ('digital','print','animated')
    or coalesce(c->>'lang','') not in ('en','es')
    or coalesce(c->>'bg','') !~ '^(original|rose|butter|sage|lavender|blue|berry|ivory)(~(rose|ivory|sage|lavender|blue|berry|black)~(rose|gold|silver|berry|black))?
    or jsonb_typeof(c->'to') is distinct from 'string' or jsonb_typeof(c->'from') is distinct from 'string' or jsonb_typeof(c->'message') is distinct from 'string'
    or length(c->>'to')>120 or length(c->>'from')>120 or length(c->>'message')>6000 then raise exception 'Invalid card customization'; end if;
  cents:=(cfg->'prices'->>(c->>'format'))::integer;
  if cents is null or cents<1 or cents>1000000 then raise exception 'Card price unavailable'; end if;
  keys:=array_append(keys,c->>'key'); total:=total+cents;
  normalized:=normalized||jsonb_build_array(jsonb_build_object('key',c->>'key','id',c->>'id','format',c->>'format','lang',c->>'lang','bg',c->>'bg','to',c->>'to','from',c->>'from','message',c->>'message','price_cents',cents));
  lines:=lines||jsonb_build_array(jsonb_build_object('name','Pop & Peel greeting card - '||(c->>'format'),'amount',cents));
 end loop;
 return jsonb_build_object('total',total,'cards',normalized,'lines',lines);
end $function$

    or jsonb_typeof(c->'to') is distinct from 'string' or jsonb_typeof(c->'from') is distinct from 'string' or jsonb_typeof(c->'message') is distinct from 'string'
    or length(c->>'to')>120 or length(c->>'from')>120 or length(c->>'message')>6000 then raise exception 'Invalid card customization'; end if;
  cents:=(cfg->'prices'->>(c->>'format'))::integer;
  if cents is null or cents<1 or cents>1000000 then raise exception 'Card price unavailable'; end if;
  keys:=array_append(keys,c->>'key'); total:=total+cents;
  normalized:=normalized||jsonb_build_array(jsonb_build_object('key',c->>'key','id',c->>'id','format',c->>'format','lang',c->>'lang','bg',c->>'bg','to',c->>'to','from',c->>'from','message',c->>'message','price_cents',cents));
  lines:=lines||jsonb_build_array(jsonb_build_object('name','Pop & Peel greeting card - '||(c->>'format'),'amount',cents));
 end loop;
 return jsonb_build_object('total',total,'cards',normalized,'lines',lines);
end $function$
;
