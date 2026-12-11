-- Candidate only: install together with verified card editor cutover; do not alter live checkout before release gates.
BEGIN;
CREATE FUNCTION public.pp_card_quote_r2_ready(p_key text,p_ref text,p_format text,p_design text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','pg_temp'
AS $fn$
DECLARE m jsonb; s jsonb; media jsonb; ids jsonb;
BEGIN
 IF coalesce(p_key,'') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR coalesce(p_ref,'') !~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR p_format IS NULL OR p_format NOT IN ('digital','print','animated') OR p_design IS NULL THEN RETURN false; END IF;
 m:=public.pp_card_draft_manifest(p_key::uuid,p_ref::uuid,false);
 IF m->>'route' IS DISTINCT FROM 'worker' THEN RETURN false; END IF;
 s:=m->'settings';media:=m->'media';
 IF (p_design='vintage-new-personal-cover') IS DISTINCT FROM (media ? 'cover') THEN RETURN false; END IF;
 IF p_format<>'animated' THEN
  IF s->'frontOnly' IS DISTINCT FROM 'true'::jsonb OR (media ? 'audio') OR (media ? 'photo') OR (s - 'frontOnly' - 'frontText' - 'coverRef')<>'{}'::jsonb THEN RETURN false; END IF;
  IF p_design<>'vintage-new-personal-cover' AND length(btrim(coalesce(s#>>'{frontText,text}',''))) NOT BETWEEN 1 AND 240 THEN RETURN false; END IF;
 END IF;
 IF s ? 'stickers' THEN
  IF jsonb_typeof(s->'stickers') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  SELECT coalesce(jsonb_agg(v->>'id'),'[]'::jsonb) INTO ids FROM jsonb_array_elements(s->'stickers') v;
  IF NOT public.pp_card_stage_decor_allowed(ids) THEN RETURN false; END IF;
 END IF;
 RETURN true;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pp_card_quote_r2_ready(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_card_quote_r2_ready(text,text,text,text) TO pp_worker;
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
    or (coalesce(c->>'id','') not in ('birthday','coffee','thanks','love','proud','holiday','cherries','ribbon','disco','letter','hug','mistletoe') and not (coalesce(c->>'id','') in ('vintage-birthday','vintage-love','vintage-coffee','vintage-thanks','vintage-bloom','vintage-celebration','vintage-merci','vintage-mindful','vintage-swans','vintage-sweet') and public.shop_vintage_card_assets_ready()) and not exists (select 1 from jsonb_array_elements(public.shop_card_club_new_ready()) r where r->>'id'=c->>'id' and r->>'lang'=c->>'lang') and coalesce(c->>'id','')<>'vintage-new-personal-cover')
    or coalesce(c->>'format','') not in ('digital','print','animated')
    or coalesce(c->>'lang','') not in ('en','es')
    or coalesce(c->>'bg','') !~ '^(original|rose|butter|sage|lavender|blue|berry|ivory)(~(rose|ivory|sage|lavender|blue|berry|black)~(rose|gold|silver|berry|black))?$'
    or jsonb_typeof(c->'to') is distinct from 'string' or jsonb_typeof(c->'from') is distinct from 'string' or jsonb_typeof(c->'message') is distinct from 'string'
    or length(c->>'to')>120 or length(c->>'from')>120 or length(c->>'message')>6000 then raise exception 'Invalid card customization'; end if;
  if c->>'extras_ref' is not null or c->>'id'='vintage-new-personal-cover' then
    if not public.pp_card_quote_r2_ready(c->>'key',c->>'extras_ref',c->>'format',c->>'id') then raise exception 'Card personalization unavailable'; end if;
  end if;
 cents:=(cfg->'prices'->>(c->>'format'))::integer;
  if cents is null or cents<1 or cents>1000000 then raise exception 'Card price unavailable'; end if;
  keys:=array_append(keys,c->>'key'); total:=total+cents;
  normalized:=normalized||jsonb_build_array(jsonb_build_object('key',c->>'key','id',c->>'id','format',c->>'format','lang',c->>'lang','bg',c->>'bg','to',c->>'to','from',c->>'from','message',c->>'message','price_cents',cents,'extras_ref',c->>'extras_ref'));
  lines:=lines||jsonb_build_array(jsonb_build_object('name','Pop & Peel greeting card - '||(c->>'format'),'amount',cents));
 end loop;
 return jsonb_build_object('total',total,'cards',normalized,'lines',lines);
end $function$;
COMMIT;
