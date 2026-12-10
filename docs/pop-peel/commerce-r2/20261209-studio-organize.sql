-- Preserve atomic organization and private pack creation; use Neon admin authorization.
CREATE OR REPLACE FUNCTION public.pp_studio_organize_neon(p_subject uuid, p_name_en text, p_name_es text, p_slug text, p_category text, p_collection text, p_items jsonb, p_pack_price integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO pg_catalog, public
AS $function$
declare n integer; target uuid; item record; affected integer; existing_collection uuid;
begin
 if public.pp_studio_neon_admin_allowed(p_subject) is distinct from true then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_slug is null or p_slug !~ '^[a-z0-9][a-z0-9-]{0,59}$' or coalesce(length(trim(p_name_en)),0) not between 1 and 80 or coalesce(length(trim(p_name_es)),0) not between 1 and 80 then raise exception 'Invalid collection name'; end if;
 if not exists(select 1 from public.shop_categories where slug=p_category) then raise exception 'Unknown category'; end if;
 if p_collection is null then raise exception 'Invalid collection' using errcode='22023'; end if;
 if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Invalid items'; end if;
 n:=jsonb_array_length(p_items);
 if n not between 1 and 100 or (select count(distinct x.public_id) from jsonb_to_recordset(p_items) as x(public_id text,title text))<>n then raise exception 'Invalid selection'; end if;
 if exists(select 1 from jsonb_to_recordset(p_items) as x(public_id text,title text) where coalesce(length(trim(x.title)),0) not between 1 and 180) then raise exception 'Invalid sticker title'; end if;
 if (select count(*) from jsonb_to_recordset(p_items) as x(public_id text,title text) join public.shop_catalog c on c.public_id=x.public_id join public.stickers s on s.id=c.sticker_id)<>n then raise exception 'Selection has missing library records'; end if;
 if p_pack_price is not null and (n<2 or p_pack_price not between 50 and 1000000) then raise exception 'Invalid pack price or member count'; end if;
 if p_pack_price is not null and exists(select 1 from public.shop_packs where slug=p_slug) then raise exception 'Pack already exists'; end if;
 perform 1 from public.stickers s where s.id in (select c.sticker_id from public.shop_catalog c join jsonb_to_recordset(p_items) as x(public_id text,title text) on c.public_id=x.public_id) order by s.id for update;
 perform 1 from public.shop_catalog c where c.public_id in (select x.public_id from jsonb_to_recordset(p_items) as x(public_id text,title text)) order by c.public_id for update;
 if p_collection='__new' then
  insert into public.collections(slug,name_en,name_es) values(p_slug,trim(p_name_en),trim(p_name_es)) returning id into target;
 elsif p_collection='__keep' then target:=null;
 else
  select id into target from public.collections where id=p_collection::uuid;
  if target is null then raise exception 'Collection not found'; end if;
 end if;
 for item in select x.public_id,trim(x.title) as title,c.sticker_id from jsonb_to_recordset(p_items) as x(public_id text,title text) join public.shop_catalog c on c.public_id=x.public_id order by c.sticker_id,c.public_id loop
  update public.shop_catalog set title=item.title,category=p_category where public_id=item.public_id and sticker_id=item.sticker_id;
  get diagnostics affected=row_count;if affected<>1 then raise exception 'Catalog changed';end if;
  update public.stickers set title=item.title,collection_id=case when p_collection='__keep' then collection_id else target end where id=item.sticker_id;
  get diagnostics affected=row_count;if affected<>1 then raise exception 'Library changed';end if;
 end loop;
 if p_pack_price is not null then
  insert into public.shop_packs(slug,name_en,name_es,price_cents,sale_enabled,published) values(p_slug,trim(p_name_en),trim(p_name_es),p_pack_price,false,false);
  insert into public.shop_pack_members(pack_slug,public_id) select p_slug,x.public_id from jsonb_to_recordset(p_items) as x(public_id text,title text);
 end if;
 return jsonb_build_object('ok',true,'updated',n,'collection_id',target,'pack_slug',case when p_pack_price is not null then p_slug else null end);
end;
$function$

REVOKE ALL ON FUNCTION public.pp_studio_organize_neon(uuid,text,text,text,text,text,jsonb,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pp_studio_organize_neon(uuid,text,text,text,text,text,jsonb,integer) TO pp_worker;
