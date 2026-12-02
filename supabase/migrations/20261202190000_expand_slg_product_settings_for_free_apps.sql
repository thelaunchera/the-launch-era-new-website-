-- Extend owner-only Studio pricing drafts to the free Self Love Gym workout app.
-- Public reads remain limited to Better Eating; admins can read all product settings.
drop policy if exists slg_product_settings_admin_select on public.slg_product_settings;
create policy slg_product_settings_admin_select
  on public.slg_product_settings for select
  to authenticated
  using (exists (select 1 from public.app_admins a where a.user_id = (select auth.uid())));

insert into public.slg_product_settings
  (id, name, price_usd, access_mode, billing_period, public_status)
values
  ('self-love-gym-free', 'Self Love Gym Free Workout App', 0, 'free', null, 'published')
on conflict (id) do nothing;
