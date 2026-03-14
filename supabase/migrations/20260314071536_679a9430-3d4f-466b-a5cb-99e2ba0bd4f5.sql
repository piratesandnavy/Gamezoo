
CREATE TABLE public.hidden_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id text NOT NULL UNIQUE,
  hidden_by uuid NOT NULL,
  hidden_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.hidden_games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage hidden games" ON public.hidden_games
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can view hidden games list" ON public.hidden_games
  FOR SELECT TO authenticated
  USING (true);
