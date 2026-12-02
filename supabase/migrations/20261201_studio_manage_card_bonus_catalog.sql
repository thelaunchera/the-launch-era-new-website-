create or replace function public.studio_set_card_bonus_catalog(p_public_ids text[])
returns integer language plpgsql security definer set search_path = public as $$
declare valid_count integer;
begin
 if auth.uid() is null or not exists (select 1 from public.studio_admins where user_id=auth.uid()) then raise exception 'Studio admin access required'; end if;
 if p_public_ids is null or cardinality(p_public_ids)<>10 or (select count(distinct x) from unnest(p_public_ids) as x)<>10 then raise exception 'Choose exactly 10 unique stickers'; end if;
 select count(*) into valid_count from public.shop_catalog where public_id=any(p_public_ids) and published=true and sale_enabled=true and original_verified=true and preview_qa='passed' and review_state='qualified' and storage_path is not null;
 if valid_count<>10 then raise exception 'Every gift sticker must be published and fully verified'; end if;
 delete from public.shop_card_bonus_catalog;
 insert into public.shop_card_bonus_catalog(public_id) select unnest(p_public_ids);
 return 10;
end; $$;
revoke all on function public.studio_set_card_bonus_catalog(text[]) from public;
grant execute on function public.studio_set_card_bonus_catalog(text[]) to authenticated;
