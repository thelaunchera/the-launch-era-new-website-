-- Only a pack that is both published AND sale-enabled is a public launch.
-- A newly created private/incomplete pack must not receive a launch timestamp.
create or replace function public.pop_peel_stamp_pack_publication()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'INSERT' then
    new.published_at := case
      when new.published is true and new.sale_enabled is true
      then statement_timestamp() else null end;
  elsif new.published is true and new.sale_enabled is true
        and (old.published is distinct from true or old.sale_enabled is distinct from true) then
    new.published_at := statement_timestamp();
  else
    -- All non-publication updates preserve the previous launch date.
    new.published_at := old.published_at;
  end if;
  return new;
end;
$$;

drop trigger if exists pop_peel_pack_publication_order on public.shop_packs;
create trigger pop_peel_pack_publication_order
before insert or update of published, sale_enabled, published_at on public.shop_packs
for each row execute function public.pop_peel_stamp_pack_publication();
