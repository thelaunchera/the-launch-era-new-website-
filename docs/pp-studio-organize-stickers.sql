-- Atomic admin-only editing. Existing private originals are not copied or changed.
begin;
create or replace function public.pp_studio_organize_stickers(p_name_en text,p_name_es text,p_slug text,p_category text,p_collection text,p_items jsonb,p_pack_price integer default null)
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare n integer; target uuid; item record; affected integer; existing_collection uuid;
begin
 if auth.uid() is null or not exists(select 1 from public.studio_admins where user_id=auth.uid()) then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_slug is null or p_slug !~ '^[a-z0-9][a-z0-9-]{0,59}$' or coalesce(length(trim(p_name_en)),0) not between 1 and 80 or coalesce(length(trim(p_name_es)),0) not between 1 and 80 then raise exception 'Invalid collection name'; end if;
 if not exists(select 1 from public.shop_categories where slug=p_category) then raise exception 'Unknown category'; end if;
 if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Invalid items'; end if;
 n:=jsonb_array_length(p_items);
 if n not between 1 and 100 or (select count(distinct x.public_id) from jsonb_to_recordset(p_items) as x(public_id text,title text))<>n then raise exception 'Invalid selection'; end if;
 if exists(select 1 from jsonb_to_recordset(p_items) as x(public_id text,title text) where coalesce(length(trim(x.title)),0) not between 1 and 180) then raise exception 'Invalid sticker title'; end if;
 if (select count(*) from jsonb_to_recordset(p_items) as x(public_id text,title text) join public.shop_catalog c on c.public_id=x.public_id join public.stickers s on s.id=c.sticker_id)<>n then raise exception 'Selection has missing library records'; end if;
 if p_pack_price is not null and (n<2 or p_pack_price not between 50 and 1000000) then raise exception 'Invalid pack price or member count'; end if;
 if p_pack_price is not null and exists(select 1 from public.shop_packs where slug=p_slug) then raise exception 'Pack already exists'; end if;
 if p_collection='__new' then
  insert into public.collections(slug,name_en,name_es) values(p_slug,trim(p_name_en),trim(p_name_es)) returning id into target;
 elsif p_collection='__keep' then target:=null;
 else
  select id into target from public.collections where id=p_collection::uuid;
  if target is null then raise exception 'Collection not found'; end if;
 end if;
 for item in select x.public_id,trim(x.title) as title,c.sticker_id from jsonb_to_recordset(p_items) as x(public_id text,title text) join public.shop_catalog c on c.public_id=x.public_id loop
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
$fn$;
revoke all on function public.pp_studio_organize_stickers(text,text,text,text,text,jsonb,integer) from public,anon,authenticated;
grant execute on function public.pp_studio_organize_stickers(text,text,text,text,text,jsonb,integer) to authenticated;

create or replace function public.pp_studio_update_pack_members(p_slug text,p_ids text[])
returns jsonb language plpgsql security definer set search_path='' as $fn$
declare n integer; locked text;
begin
 if auth.uid() is null or not exists(select 1 from public.studio_admins where user_id=auth.uid()) then raise exception 'Not authorized' using errcode='42501'; end if;
 n:=cardinality(p_ids);
 if n is null or n not between 2 and 100 or (select count(distinct x) from unnest(p_ids) x)<>n then raise exception 'Invalid selection'; end if;
 select slug into locked from public.shop_packs where slug=p_slug and not published and not sale_enabled for update;
 if locked is null then raise exception 'Pack is not private'; end if;
 if (select count(*) from public.shop_catalog where public_id=any(p_ids))<>n then raise exception 'Missing sticker'; end if;
 delete from public.shop_pack_members where pack_slug=p_slug;
 insert into public.shop_pack_members(pack_slug,public_id) select p_slug,x from unnest(p_ids) x;
 return jsonb_build_object('ok',true,'count',n);
end;
$fn$;
revoke all on function public.pp_studio_update_pack_members(text,text[]) from public,anon,authenticated;
grant execute on function public.pp_studio_update_pack_members(text,text[]) to authenticated;

commit;
