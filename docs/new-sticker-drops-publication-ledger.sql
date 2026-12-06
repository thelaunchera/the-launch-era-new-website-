-- Proposed schema; apply only after release QA.
-- Existing sellable catalog is seeded as historical, never queued.
begin;
create table if not exists public.pp_sticker_drop_publications (
 public_id text primary key,
 first_published_at timestamptz not null default clock_timestamp(),
 historical boolean not null default false
);
alter table public.pp_sticker_drop_publications enable row level security;
revoke all on public.pp_sticker_drop_publications from public, anon, authenticated;
grant select, insert on public.pp_sticker_drop_publications to service_role;
lock table public.shop_catalog in share row exclusive mode;
insert into public.pp_sticker_drop_publications(public_id,historical)
 select public_id,true from public.shop_catalog
 where published and sale_enabled and original_verified
 and review_state='qualified' and preview_qa in ('passed','legacy')
 on conflict(public_id) do nothing;
create or replace function public.pp_record_sticker_drop_publication()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.published and new.sale_enabled and new.original_verified
 and new.review_state='qualified' and new.preview_qa in ('passed','legacy') then
 insert into public.pp_sticker_drop_publications(public_id)
 values(new.public_id) on conflict(public_id) do nothing;
 end if;
 return new;
end;
$$;
revoke all on function public.pp_record_sticker_drop_publication() from public, anon, authenticated;
drop trigger if exists pp_record_sticker_drop_publication on public.shop_catalog;
create trigger pp_record_sticker_drop_publication after insert or update of published,sale_enabled,original_verified,review_state,preview_qa on public.shop_catalog
for each row execute function public.pp_record_sticker_drop_publication();
commit;
