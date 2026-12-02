-- Keep private artwork metadata inaccessible through direct table reads.
-- Studio admins list it through this authenticated SECURITY DEFINER RPC.
create or replace function public.studio_list_card_artwork()
returns setof public.shop_vintage_card_artwork
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $function$
begin
  if auth.uid() is null
     or not exists (
       select 1 from public.studio_admins a where a.user_id = auth.uid()
     ) then
    raise exception 'Studio admin access required' using errcode = '42501';
  end if;

  return query
    select a.*
    from public.shop_vintage_card_artwork a
    order by a.design_id, a.language;
end;
$function$;

revoke all on function public.studio_list_card_artwork() from public, anon;
grant execute on function public.studio_list_card_artwork() to authenticated;
