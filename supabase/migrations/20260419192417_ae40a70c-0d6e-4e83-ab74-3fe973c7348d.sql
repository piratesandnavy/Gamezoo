-- Pending counts for tab pulse indicators
CREATE OR REPLACE FUNCTION public.get_admin_pending_counts()
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT jsonb_build_object(
    'pending_community', (
      SELECT COUNT(*) FROM public.community_games WHERE status = 'pending'
    ),
    'pending_bugs', (
      SELECT COUNT(*) FROM public.bug_reports WHERE status IN ('new', 'confirmed')
    ),
    'flagged_games', (
      SELECT COUNT(*) FROM public.nsfw_games WHERE flagged_at >= now() - interval '7 days'
    )
  ) INTO result;

  RETURN result;
END;
$$;

-- Aggregated metrics for monitoring dashboard
CREATE OR REPLACE FUNCTION public.get_admin_metrics(days integer DEFAULT 7)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  period_start timestamptz;
  prev_period_start timestamptz;
  cur_dau bigint;
  prev_dau bigint;
  cur_signups bigint;
  prev_signups bigint;
  cur_sessions bigint;
  prev_sessions bigint;
  cur_gems_spent bigint;
  top_games jsonb;
  feature_usage jsonb;
  funnel jsonb;
  funnel_signups bigint;
  funnel_played bigint;
  funnel_returned bigint;
  funnel_paid bigint;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  period_start := now() - (days || ' days')::interval;
  prev_period_start := now() - (days * 2 || ' days')::interval;

  -- DAU (distinct users with sessions in window)
  SELECT COUNT(DISTINCT user_id) INTO cur_dau
  FROM public.game_sessions WHERE played_at >= period_start;

  SELECT COUNT(DISTINCT user_id) INTO prev_dau
  FROM public.game_sessions
  WHERE played_at >= prev_period_start AND played_at < period_start;

  -- Signups (new profiles)
  SELECT COUNT(*) INTO cur_signups
  FROM public.profiles WHERE created_at >= period_start;

  SELECT COUNT(*) INTO prev_signups
  FROM public.profiles
  WHERE created_at >= prev_period_start AND created_at < period_start;

  -- Sessions
  SELECT COUNT(*) INTO cur_sessions
  FROM public.game_sessions WHERE played_at >= period_start;

  SELECT COUNT(*) INTO prev_sessions
  FROM public.game_sessions
  WHERE played_at >= prev_period_start AND played_at < period_start;

  -- Gems spent
  SELECT COALESCE(SUM(gems_spent), 0) INTO cur_gems_spent
  FROM public.user_purchases WHERE purchased_at >= period_start;

  -- Top 10 games
  SELECT COALESCE(jsonb_agg(t ORDER BY t.sessions DESC), '[]'::jsonb)
  INTO top_games
  FROM (
    SELECT game_id, COUNT(*)::bigint AS sessions
    FROM public.game_sessions
    WHERE played_at >= period_start
    GROUP BY game_id
    ORDER BY sessions DESC
    LIMIT 10
  ) t;

  -- Feature adoption counters
  feature_usage := jsonb_build_object(
    'ai_builds', (SELECT COUNT(*) FROM public.community_games WHERE created_at >= period_start),
    'challenges_created', (SELECT COUNT(*) FROM public.challenges WHERE created_at >= period_start),
    'paid_conversions', (
      SELECT COUNT(*) FROM public.profiles
      WHERE is_subscribed = true AND updated_at >= period_start
    ),
    'pet_interactions', (
      SELECT COALESCE(SUM(
        COALESCE(feed_today,0) + COALESCE(play_today,0) +
        COALESCE(bathe_today,0) + COALESCE(rest_today,0)
      ), 0)::bigint
      FROM public.home_pets
    ),
    'daily_challenge_plays', (
      SELECT COUNT(*) FROM public.challenge_attempts
      WHERE played_at >= period_start
    ),
    'gem_purchases', (
      SELECT COUNT(*) FROM public.user_purchases WHERE purchased_at >= period_start
    )
  );

  -- Funnel
  SELECT COUNT(*) INTO funnel_signups
  FROM public.profiles WHERE created_at >= period_start;

  SELECT COUNT(DISTINCT p.user_id) INTO funnel_played
  FROM public.profiles p
  JOIN public.game_sessions s ON s.user_id = p.user_id
  WHERE p.created_at >= period_start;

  SELECT COUNT(DISTINCT p.user_id) INTO funnel_returned
  FROM public.profiles p
  JOIN public.game_sessions s ON s.user_id = p.user_id
  WHERE p.created_at >= period_start
    AND s.played_at::date > p.created_at::date;

  SELECT COUNT(*) INTO funnel_paid
  FROM public.profiles
  WHERE created_at >= period_start AND is_subscribed = true;

  funnel := jsonb_build_object(
    'signups', funnel_signups,
    'played', funnel_played,
    'returned', funnel_returned,
    'paid', funnel_paid
  );

  result := jsonb_build_object(
    'days', days,
    'dau', jsonb_build_object('current', cur_dau, 'previous', prev_dau),
    'signups', jsonb_build_object('current', cur_signups, 'previous', prev_signups),
    'sessions', jsonb_build_object('current', cur_sessions, 'previous', prev_sessions),
    'gems_spent', cur_gems_spent,
    'top_games', top_games,
    'feature_usage', feature_usage,
    'funnel', funnel,
    'generated_at', now()
  );

  RETURN result;
END;
$$;