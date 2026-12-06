-- Restrict private post snapshots to authorized Pop & Peel Studio administrators.
alter policy "Authenticated Pop Peel Studio can read Metricool snapshot" on public.pp_metricool_post_snapshot to authenticated using (brand_key = 'pop_and_peel' and exists (select 1 from public.studio_admins a where a.user_id = (select auth.uid())));
