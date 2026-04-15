CREATE TABLE public.nsfw_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id text NOT NULL UNIQUE,
  flagged_by uuid NOT NULL,
  flagged_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.nsfw_games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage nsfw games" ON public.nsfw_games
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can view nsfw games list" ON public.nsfw_games
  FOR SELECT TO authenticated USING (true);