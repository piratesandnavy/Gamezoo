CREATE TABLE public.game_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  idea text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.game_suggestions ENABLE ROW LEVEL SECURITY;

-- Anyone can insert suggestions (public-facing feature)
CREATE POLICY "Anyone can submit a suggestion"
  ON public.game_suggestions
  FOR INSERT
  TO public
  WITH CHECK (true);

-- Only the submitter can view (no viewing needed, but admin can via service role)
CREATE POLICY "No public reads"
  ON public.game_suggestions
  FOR SELECT
  TO authenticated
  USING (false);