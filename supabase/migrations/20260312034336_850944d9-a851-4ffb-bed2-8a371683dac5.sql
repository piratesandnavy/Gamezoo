CREATE TABLE public.referral_milestone_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  milestone_count integer NOT NULL,
  reward_text text NOT NULL,
  claimed_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, milestone_count)
);

ALTER TABLE public.referral_milestone_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own milestone claims"
ON public.referral_milestone_claims
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own milestone claims"
ON public.referral_milestone_claims
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);