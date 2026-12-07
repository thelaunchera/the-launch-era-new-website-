-- Read-only aggregate history; no subscriber identities or provider IDs.
create or replace function public.pp_studio_sticker_drop_history()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
 if auth.uid() is null or not exists(select 1 from public.studio_admins where user_id=auth.uid()) then
  raise exception 'Forbidden' using errcode='42501';
 end if;
 select jsonb_build_object(
  'next_eligible_at', (select greatest((select max(created_at) from public.pp_sticker_drop_editions),(select max(sent_at) from public.pp_sticker_drop_deliveries)) + interval '7 days'),
  'editions', coalesce((select jsonb_agg(to_jsonb(h) order by h.created_at desc) from (
   select e.created_at, e.template->>'featured_pack' as pack_slug,
    (select p.name_en from public.shop_packs p where p.slug=e.template->>'featured_pack') as pack_name,
    e.template->>'image_url' as image_url, cardinality(e.public_ids) as sticker_count,
    count(d.id) as recipients, count(d.id) filter(where d.status='sent') as sent,
    count(d.id) filter(where d.status in ('queued','sending')) as pending,
    count(d.id) filter(where d.status='review') as review,
    count(d.id) filter(where d.status='skipped') as skipped, max(d.sent_at) as last_sent_at
   from (select * from public.pp_sticker_drop_editions order by created_at desc limit 24) e
   left join public.pp_sticker_drop_deliveries d on d.edition_id=e.id
   group by e.id,e.created_at,e.template,e.public_ids
  ) h),'[]'::jsonb)
 ) into result;
 return result;
end;
$$;
revoke all on function public.pp_studio_sticker_drop_history() from public, anon, authenticated;
grant execute on function public.pp_studio_sticker_drop_history() to authenticated;
