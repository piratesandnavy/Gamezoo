
-- Add wager_label and challenge_slug to challenges table
ALTER TABLE public.challenges
  ADD COLUMN IF NOT EXISTS wager_label text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS challenge_slug text DEFAULT NULL;

-- Create unique index on challenge_slug (nullable, so only non-null values are constrained)
CREATE UNIQUE INDEX IF NOT EXISTS challenges_slug_unique ON public.challenges (challenge_slug) WHERE challenge_slug IS NOT NULL;

-- Create challenge_attempts table for public leaderboard
CREATE TABLE IF NOT EXISTS public.challenge_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  user_id uuid DEFAULT NULL,
  display_name text DEFAULT 'Anonymous',
  score integer NOT NULL DEFAULT 0,
  played_at timestamptz DEFAULT now()
);

ALTER TABLE public.challenge_attempts ENABLE ROW LEVEL SECURITY;

-- Anyone can view attempts (public leaderboard)
CREATE POLICY "Anyone can view attempts" ON public.challenge_attempts FOR SELECT TO public USING (true);

-- Anyone can insert attempts (anonymous play)
CREATE POLICY "Anyone can insert attempts" ON public.challenge_attempts FOR INSERT TO public WITH CHECK (true);

-- Also allow anon to view challenges with a slug (for public challenge pages)
CREATE POLICY "Anon can view slugged challenges" ON public.challenges FOR SELECT TO anon USING (challenge_slug IS NOT NULL);

-- Create challenge-og storage bucket for caching OG images
INSERT INTO storage.buckets (id, name, public) VALUES ('challenge-og', 'challenge-og', true) ON CONFLICT DO NOTHING;
