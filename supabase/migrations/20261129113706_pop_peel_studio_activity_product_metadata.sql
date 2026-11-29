-- Metadata only for verified Studio administrators. No recipient, message, share ID or extras access.
grant select (order_id,design_id,format,language) on public.shop_order_cards to authenticated;
grant select (order_id,edition,format,is_gift) on public.shop_order_planners to authenticated;
create policy studio_activity_cards_read on public.shop_order_cards for select to authenticated using (exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
create policy studio_activity_planners_read on public.shop_order_planners for select to authenticated using (exists (select 1 from public.studio_admins a where a.user_id=(select auth.uid())));
