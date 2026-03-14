
-- Create challenges table
CREATE TABLE public.challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id text NOT NULL,
  challenger_id uuid NOT NULL,
  opponent_id uuid,
  wager_gems integer NOT NULL DEFAULT 10,
  challenger_score integer,
  opponent_score integer,
  status text NOT NULL DEFAULT 'open',
  winner_id uuid,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;

-- Users can see challenges they're part of
CREATE POLICY "Users can view own challenges" ON public.challenges
  FOR SELECT TO authenticated
  USING (auth.uid() = challenger_id OR auth.uid() = opponent_id);

-- Challenger can create
CREATE POLICY "Users can create challenges" ON public.challenges
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = challenger_id);

-- Challenger can update their score, opponent can accept and update their score
CREATE POLICY "Users can update own challenge fields" ON public.challenges
  FOR UPDATE TO authenticated
  USING (auth.uid() = challenger_id OR auth.uid() = opponent_id);

-- Resolve challenge function (security definer to update both profiles)
CREATE OR REPLACE FUNCTION public.resolve_challenge(challenge_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c record;
BEGIN
  SELECT * INTO c FROM public.challenges WHERE id = challenge_id;
  IF c IS NULL OR c.status != 'accepted' THEN RETURN; END IF;
  IF c.challenger_score IS NULL OR c.opponent_score IS NULL THEN RETURN; END IF;

  IF c.challenger_score > c.opponent_score THEN
    -- Challenger wins
    UPDATE public.challenges SET status = 'completed', winner_id = c.challenger_id WHERE id = challenge_id;
    UPDATE public.profiles SET gems = gems + (c.wager_gems * 2) WHERE user_id = c.challenger_id;
  ELSIF c.opponent_score > c.challenger_score THEN
    -- Opponent wins
    UPDATE public.challenges SET status = 'completed', winner_id = c.opponent_id WHERE id = challenge_id;
    UPDATE public.profiles SET gems = gems + (c.wager_gems * 2) WHERE user_id = c.opponent_id;
  ELSE
    -- Tie: refund both
    UPDATE public.challenges SET status = 'completed' WHERE id = challenge_id;
    UPDATE public.profiles SET gems = gems + c.wager_gems WHERE user_id = c.challenger_id;
    UPDATE public.profiles SET gems = gems + c.wager_gems WHERE user_id = c.opponent_id;
  END IF;
END;
$$;
