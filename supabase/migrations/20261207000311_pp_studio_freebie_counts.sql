create or replace function public.pp_studio_freebie_counts() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not exists(select 1 from public.studio_admins where user_id=auth.uid()) then raise exception 'Forbidden' using errcode='42501'; end if;
 return jsonb_build_object('fitness_members',(select count(*) from public.shop_freebie_members),'mini_requests',(select count(*) from public.shop_mini_planner_access),'mini_confirmed',(select count(*) from public.shop_mini_planner_access where confirmed_at is not null),'creative_variants',(select count(*) from public.pp_creative_freebie_resources where published and not archived),'creative_products',(select count(distinct product) from public.pp_creative_freebie_resources where published and not archived),'creative_requests',(select count(*) from public.pp_creative_freebie_requests));
end; $$;
revoke all on function public.pp_studio_freebie_counts() from public,anon,authenticated;
grant execute on function public.pp_studio_freebie_counts() to authenticated;
