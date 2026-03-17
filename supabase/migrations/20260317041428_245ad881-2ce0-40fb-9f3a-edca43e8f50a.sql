
CREATE OR REPLACE FUNCTION public.get_game_stats()
RETURNS TABLE(game_id text, total_plays bigint, avg_rating numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT
    COALESCE(s.game_id, r.game_id) AS game_id,
    COALESCE(s.total_plays, 0) AS total_plays,
    ROUND(r.avg_rating, 1) AS avg_rating
  FROM
    (SELECT game_id, COUNT(*) AS total_plays FROM public.game_sessions GROUP BY game_id) s
  FULL OUTER JOIN
    (SELECT game_id, AVG(rating)::numeric AS avg_rating FROM public.game_ratings GROUP BY game_id) r
  ON s.game_id = r.game_id;
$$;
