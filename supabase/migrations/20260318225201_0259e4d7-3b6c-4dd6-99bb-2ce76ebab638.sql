
ALTER TABLE public.game_sessions ADD COLUMN IF NOT EXISTS device_type text DEFAULT NULL;

CREATE OR REPLACE VIEW public.tesla_retention_stats AS
WITH tesla_users AS (
  SELECT user_id, DATE(played_at) AS play_date
  FROM public.game_sessions
  WHERE device_type = 'tesla'
),
first_days AS (
  SELECT user_id, MIN(play_date) AS first_day
  FROM tesla_users GROUP BY user_id
)
SELECT
  COUNT(DISTINCT f.user_id) AS total_tesla_users,
  COUNT(DISTINCT CASE WHEN t.play_date = f.first_day + 1 THEN f.user_id END) AS day1_retained,
  COUNT(DISTINCT CASE WHEN t.play_date <= f.first_day + 7 AND t.play_date > f.first_day THEN f.user_id END) AS day7_retained
FROM first_days f
JOIN tesla_users t ON t.user_id = f.user_id;
