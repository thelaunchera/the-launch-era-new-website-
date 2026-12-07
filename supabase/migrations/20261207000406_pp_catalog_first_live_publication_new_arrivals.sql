-- Actual commercial publication dates for the weekly New Arrivals display.
-- Historical publications deliberately remain undated.
alter table public.shop_catalog add column if not exists published_at timestamptz;

create or replace function public.pp_catalog_first_live_publication()
returns trigger language plpgsql
set search_path = public, pg_temp
as $function$
begin
  if new.published is true
     and new.sale_enabled is true
     and new.original_verified is true
     and new.review_state = 'qualified'
     and new.preview_qa in ('passed','legacy')
     and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$function$;

drop trigger if exists pp_catalog_first_live_publication_trigger on public.shop_catalog;
create trigger pp_catalog_first_live_publication_trigger
before insert or update of published, sale_enabled, original_verified, review_state, preview_qa
on public.shop_catalog for each row
execute function public.pp_catalog_first_live_publication();

revoke all on function public.pp_catalog_first_live_publication() from public;
grant select (published_at) on public.shop_catalog to anon;

-- Only copy verified non-historical dates already recorded in the delivery ledger.
update public.shop_catalog c
set published_at = p.first_published_at
from public.pp_sticker_drop_publications p
where c.public_id = p.public_id
  and p.historical is false
  and c.published is true
  and c.sale_enabled is true
  and c.original_verified is true
  and c.review_state = 'qualified'
  and c.preview_qa in ('passed','legacy')
  and c.published_at is null;

notify pgrst, 'reload schema';
