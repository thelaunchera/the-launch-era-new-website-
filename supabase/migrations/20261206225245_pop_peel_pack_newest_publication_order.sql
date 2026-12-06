-- A pack's display order is its most recent publication, not its name or edit time.
-- Existing published packs have no historical publish timestamp; leave them NULL
-- so they keep their existing alphabetical order until deliberately republished.
alter table public.shop_packs
  add column if not exists published_at timestamptz;

comment on column public.shop_packs.published_at is
  'Latest successful transition to published; NULL for historical packs without a recorded publication time.';

create or replace function public.pop_peel_stamp_pack_publication()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'INSERT' then
    new.published_at := case when new.published is true then statement_timestamp() else null end;
  elsif new.published is true and old.published is distinct from true then
    new.published_at := statement_timestamp();
  else
    -- Names, prices, artwork and other edits must never change the ordering.
    new.published_at := old.published_at;
  end if;
  return new;
end;
$$;

drop trigger if exists pop_peel_pack_publication_order on public.shop_packs;
create trigger pop_peel_pack_publication_order
before insert or update of published, published_at on public.shop_packs
for each row execute function public.pop_peel_stamp_pack_publication();

revoke all on function public.pop_peel_stamp_pack_publication() from public;
