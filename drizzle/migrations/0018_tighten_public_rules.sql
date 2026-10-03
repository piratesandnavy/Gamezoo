-- game_ratings: own rows only; public aggregate via RPC
DROP POLICY IF EXISTS "Users can view all ratings" ON public.game_ratings;
DROP POLICY IF EXISTS "Anon can view ratings" ON public.game_ratings;
CREATE POLICY "Users can view own ratings" ON public.game_ratings FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.get_game_rating_summary(_game_id text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object('avg', COALESCE(ROUND(AVG(rating)::numeric,1),0), 'count', COUNT(*))
  FROM public.game_ratings WHERE game_id = _game_id
$$;
GRANT EXECUTE ON FUNCTION public.get_game_rating_summary(text) TO anon, authenticated;

-- hidden / featured: admins read table; everyone gets ids via RPC
DROP POLICY IF EXISTS "Anyone can view hidden games list" ON public.hidden_games;
DROP POLICY IF EXISTS "Anyone can view featured games" ON public.featured_games;

CREATE OR REPLACE FUNCTION public.get_hidden_game_ids()
RETURNS SETOF text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT game_id FROM public.hidden_games
$$;
CREATE OR REPLACE FUNCTION public.get_featured_game_ids()
RETURNS TABLE(game_id text, sort_order integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT game_id, sort_order FROM public.featured_games ORDER BY sort_order
$$;
GRANT EXECUTE ON FUNCTION public.get_hidden_game_ids() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_featured_game_ids() TO anon, authenticated;

-- score_genre_lookup: only used inside a security definer function
DROP POLICY IF EXISTS "Anyone can read genre lookup" ON public.score_genre_lookup;

-- game_state: signed-in players only
DROP POLICY IF EXISTS "Anyone can view game state" ON public.game_state;
CREATE POLICY "Signed-in users can view game state" ON public.game_state FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

-- game_suggestions: validated submissions
DROP POLICY IF EXISTS "Anyone can submit a suggestion" ON public.game_suggestions;
CREATE POLICY "Anyone can submit a valid suggestion" ON public.game_suggestions FOR INSERT TO anon, authenticated
WITH CHECK (
  char_length(btrim(name)) BETWEEN 1 AND 100
  AND char_length(email) BETWEEN 3 AND 255 AND email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
  AND char_length(btrim(idea)) BETWEEN 1 AND 2000
);

-- bug screenshots: per-user folder uploads, no public listing
DROP POLICY IF EXISTS "Authenticated users can upload bug screenshots" ON storage.objects;
CREATE POLICY "Users upload bug screenshots to own folder" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'bug-screenshots' AND (storage.foldername(name))[1] = (select auth.uid()::text));
DROP POLICY IF EXISTS "Public read access for bug screenshots" ON storage.objects;
CREATE POLICY "Owners and admins can read bug screenshots" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'bug-screenshots' AND ((storage.foldername(name))[1] = (select auth.uid()::text) OR public.has_role(auth.uid(), 'admin'::app_role)));