
-- 1. Create featured_games table
CREATE TABLE public.featured_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id text UNIQUE NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  featured_by uuid NOT NULL,
  featured_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.featured_games ENABLE ROW LEVEL SECURITY;

-- Public can read featured games
CREATE POLICY "Anyone can view featured games"
  ON public.featured_games FOR SELECT
  TO public
  USING (true);

-- Only admins can manage featured games
CREATE POLICY "Admins can manage featured games"
  ON public.featured_games FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 2. Allow admins to update any profile
CREATE POLICY "Admins can update any profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 3. Allow admins to read all game sessions (for admin dashboard)
CREATE POLICY "Admins can view all game sessions"
  ON public.game_sessions FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- 4. Allow admins to read game suggestions
CREATE POLICY "Admins can view game suggestions"
  ON public.game_suggestions FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
