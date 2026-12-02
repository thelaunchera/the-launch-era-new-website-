-- Explicitly route each Coach Desk inquiry to one coach before follow-up generation.
-- NULL means unassigned and is intentionally ignored by the automation worker.
ALTER TABLE public.slg_inquiries
  ADD COLUMN IF NOT EXISTS assigned_coach_id uuid
  REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS slg_inquiries_assigned_coach_followup_idx
  ON public.slg_inquiries (assigned_coach_id, created_at)
  WHERE assigned_coach_id IS NOT NULL;

COMMENT ON COLUMN public.slg_inquiries.assigned_coach_id IS
  'Coach user assigned by an authorized admin. Automated follow-ups are never generated while this value is NULL.';
