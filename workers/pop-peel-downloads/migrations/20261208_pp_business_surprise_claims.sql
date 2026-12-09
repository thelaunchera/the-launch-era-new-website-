-- Isolated, additive campaign entitlement. Apply only after review.
-- No checkout/order writes and no marketing subscription.
BEGIN;
CREATE TABLE IF NOT EXISTS public.pp_business_surprise_claims (
 campaign text NOT NULL CHECK (campaign = 'business-surprise-202612'),
 recipient_id text NOT NULL CHECK (length(recipient_id) BETWEEN 1 AND 255),
 claimed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (campaign, recipient_id)
);
ALTER TABLE public.pp_business_surprise_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pp_business_surprise_claims FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.pp_business_surprise_claims TO pp_worker;
CREATE POLICY pp_business_surprise_worker_select ON public.pp_business_surprise_claims FOR SELECT TO pp_worker USING (true);
CREATE POLICY pp_business_surprise_worker_insert ON public.pp_business_surprise_claims FOR INSERT TO pp_worker WITH CHECK (campaign = 'business-surprise-202612');
COMMIT;
-- Worker must derive recipient_id from a verified Neon Auth identity, never request JSON.
-- INSERT ... ON CONFLICT (campaign,recipient_id) DO NOTHING; then read same key.
