
-- Allow users to delete their own completed/expired challenges
CREATE POLICY "Users can delete own completed challenges"
ON public.challenges
FOR DELETE
TO authenticated
USING (
  (auth.uid() = challenger_id OR auth.uid() = opponent_id)
  AND status = 'completed'
);

-- Security definer function to cancel an open challenge and refund gems
CREATE OR REPLACE FUNCTION public.cancel_challenge(challenge_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  c record;
BEGIN
  SELECT * INTO c FROM public.challenges WHERE id = challenge_id;
  IF c IS NULL THEN RAISE EXCEPTION 'Challenge not found'; END IF;
  IF c.status != 'open' THEN RAISE EXCEPTION 'Can only cancel open challenges'; END IF;
  IF c.challenger_id != auth.uid() THEN RAISE EXCEPTION 'Only the challenger can cancel'; END IF;

  -- Refund gems to challenger
  UPDATE public.profiles SET gems = gems + c.wager_gems WHERE user_id = c.challenger_id;
  -- Mark as cancelled
  UPDATE public.challenges SET status = 'cancelled' WHERE id = challenge_id;
END;
$$;
