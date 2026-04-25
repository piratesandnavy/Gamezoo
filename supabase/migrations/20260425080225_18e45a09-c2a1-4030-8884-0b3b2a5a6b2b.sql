-- ====================================================================
-- BIG POLISH PASS: 3 connected migrations bundled
--   1. Fix score/points/level math (use raw score, gems from metadata)
--   2. Welcome gift idempotency (audit log + guard trigger)
--   3. score_genre_lookup + get_score_context RPC for unified feedback
-- ====================================================================

-- -----------------------------------------------------------------
-- 1. Rewrite update_profile_on_session() to use raw score for points
--    and read gem award from metadata.gems_awarded
-- -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_profile_on_session()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  current_points integer;
  new_points integer;
  new_level integer;
  gems_earned integer;
  prev_played date;
  today_date date;
  new_streak integer;
BEGIN
  SELECT points, streak, last_played_at
  INTO current_points, new_streak, prev_played
  FROM public.profiles WHERE user_id = NEW.user_id;

  today_date := CURRENT_DATE;

  IF prev_played IS NULL OR prev_played < today_date THEN
    IF prev_played = today_date - 1 THEN
      new_streak := COALESCE(new_streak, 0) + 1;
    ELSE
      new_streak := 1;
    END IF;
  END IF;

  -- Use the RAW score (NEW.score is now real, not normalized).
  new_points := COALESCE(current_points, 0) + NEW.score;
  new_level := GREATEST(1, (new_points / 1000) + 1);

  -- Honor pre-computed gems from client (after caps). Fallback to legacy
  -- formula for safety if metadata is missing.
  gems_earned := COALESCE(
    NULLIF((NEW.metadata->>'gems_awarded')::int, NULL),
    GREATEST(0, NEW.score / 100)
  );

  UPDATE public.profiles
  SET points = new_points,
      level = new_level,
      streak = new_streak,
      gems = gems + GREATEST(0, gems_earned),
      last_played_at = today_date,
      updated_at = now()
  WHERE user_id = NEW.user_id;

  RETURN NEW;
END;
$function$;

-- -----------------------------------------------------------------
-- 2a. Welcome gift audit log (one row per user, ever)
-- -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.welcome_gift_log (
  user_id uuid PRIMARY KEY,
  granted_at timestamptz NOT NULL DEFAULT now(),
  collectible_id uuid
);

ALTER TABLE public.welcome_gift_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own welcome log"
ON public.welcome_gift_log
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own welcome log"
ON public.welcome_gift_log
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- -----------------------------------------------------------------
-- 2b. Guard: max one home_pet per user with collectible_id IS NULL
-- -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_single_orphan_pet()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.collectible_id IS NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.home_pets
      WHERE user_id = NEW.user_id
        AND collectible_id IS NULL
        AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
    ) THEN
      RAISE EXCEPTION 'A starter pet (no collectible) already exists for this user';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_single_orphan_pet_trigger ON public.home_pets;
CREATE TRIGGER enforce_single_orphan_pet_trigger
BEFORE INSERT ON public.home_pets
FOR EACH ROW
EXECUTE FUNCTION public.enforce_single_orphan_pet();

-- -----------------------------------------------------------------
-- 3a. score_genre_lookup table for category mapping
-- -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.score_genre_lookup (
  game_id text PRIMARY KEY,
  category text NOT NULL DEFAULT 'Other'
);

ALTER TABLE public.score_genre_lookup ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read genre lookup"
ON public.score_genre_lookup
FOR SELECT
TO public
USING (true);

-- -----------------------------------------------------------------
-- 3b. get_score_context RPC — single read for the feedback panel
-- -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_score_context(
  _user_id uuid,
  _game_id text,
  _score integer
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  pb integer;
  total_players integer;
  beat_players integer;
  cat text;
  cat_rank integer;
  cat_total integer;
  game_total_sessions integer;
BEGIN
  SELECT COALESCE(MAX(score), 0) INTO pb
  FROM public.game_sessions
  WHERE user_id = _user_id AND game_id = _game_id;

  SELECT COUNT(DISTINCT user_id) INTO total_players
  FROM public.game_sessions
  WHERE game_id = _game_id;

  SELECT COUNT(DISTINCT user_id) INTO beat_players
  FROM public.game_sessions
  WHERE game_id = _game_id AND score < _score;

  SELECT COUNT(*) INTO game_total_sessions
  FROM public.game_sessions
  WHERE game_id = _game_id;

  SELECT category INTO cat
  FROM public.score_genre_lookup
  WHERE game_id = _game_id;
  cat := COALESCE(cat, 'Other');

  -- Today's category rank: count distinct users with higher max-today
  WITH today_in_cat AS (
    SELECT s.user_id, MAX(s.score) AS s
    FROM public.game_sessions s
    JOIN public.score_genre_lookup l ON l.game_id = s.game_id
    WHERE l.category = cat
      AND s.played_at >= CURRENT_DATE
    GROUP BY s.user_id
  )
  SELECT COUNT(*) + 1, (SELECT COUNT(*) FROM today_in_cat)
  INTO cat_rank, cat_total
  FROM today_in_cat
  WHERE s > _score;

  RETURN jsonb_build_object(
    'personal_best', pb,
    'world_total_players', total_players,
    'world_beat_players', beat_players,
    'world_total_sessions', game_total_sessions,
    'category', cat,
    'category_rank_today', COALESCE(cat_rank, 1),
    'category_total_today', COALESCE(cat_total, 0)
  );
END;
$$;