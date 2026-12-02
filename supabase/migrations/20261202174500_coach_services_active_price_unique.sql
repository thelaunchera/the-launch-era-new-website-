-- Enforce a single active Stripe price per coach membership.
create unique index if not exists coach_services_one_active_per_membership_idx
  on public.coach_services (coach_id, membership_id)
  where active = true;
