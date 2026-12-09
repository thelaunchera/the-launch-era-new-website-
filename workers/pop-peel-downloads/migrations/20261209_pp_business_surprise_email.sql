BEGIN;
ALTER TABLE public.pp_business_surprise_claims ADD COLUMN IF NOT EXISTS gift_email_sent_at timestamptz, ADD COLUMN IF NOT EXISTS gift_email_id text, ADD COLUMN IF NOT EXISTS gift_email_attempt_at timestamptz;
GRANT UPDATE (gift_email_sent_at,gift_email_id,gift_email_attempt_at) ON public.pp_business_surprise_claims TO pp_worker;
CREATE POLICY pp_business_surprise_worker_email_update ON public.pp_business_surprise_claims FOR UPDATE TO pp_worker USING (campaign='business-surprise-202612') WITH CHECK (campaign='business-surprise-202612');
COMMIT;
