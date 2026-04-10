
CREATE TABLE public.community_games (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  creator_id uuid NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  genre text NOT NULL DEFAULT 'arcade',
  emoji text NOT NULL DEFAULT '🎮',
  prompt text NOT NULL,
  html_code text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  admin_notes text DEFAULT '',
  plays integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.community_games ENABLE ROW LEVEL SECURITY;

-- Everyone can view approved games
CREATE POLICY "Anyone can view approved community games"
ON public.community_games FOR SELECT
USING (status = 'approved');

-- Creators can view their own games (any status)
CREATE POLICY "Creators can view own games"
ON public.community_games FOR SELECT
TO authenticated
USING (auth.uid() = creator_id);

-- Admins can view all games
CREATE POLICY "Admins can view all community games"
ON public.community_games FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Authenticated users can create games
CREATE POLICY "Users can create community games"
ON public.community_games FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = creator_id);

-- Admins can update any game
CREATE POLICY "Admins can update community games"
ON public.community_games FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Admins can delete community games
CREATE POLICY "Admins can delete community games"
ON public.community_games FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Index for fast lookups
CREATE INDEX idx_community_games_status ON public.community_games(status);
CREATE INDEX idx_community_games_creator ON public.community_games(creator_id);
