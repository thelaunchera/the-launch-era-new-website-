grant select, update on public.pp_purchase_bonus_resources to authenticated;
drop policy if exists "Studio admins can read purchase bonus resources" on public.pp_purchase_bonus_resources;
create policy "Studio admins can read purchase bonus resources"
  on public.pp_purchase_bonus_resources
  for select
  to authenticated
  using (exists (
    select 1 from public.studio_admins a
    where a.user_id = (select auth.uid())
  ));
drop policy if exists "Studio admins can update purchase bonus resources" on public.pp_purchase_bonus_resources;
create policy "Studio admins can update purchase bonus resources"
  on public.pp_purchase_bonus_resources
  for update
  to authenticated
  using (exists (
    select 1 from public.studio_admins a
    where a.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.studio_admins a
    where a.user_id = (select auth.uid())
  ));