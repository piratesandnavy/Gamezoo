-- PROFILES: only own row directly; public fields via functions
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE OR REPLACE FUNCTION public.get_public_profiles(_ids uuid[])
RETURNS TABLE(user_id uuid, username text, avatar_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.user_id, p.username, p.avatar_url FROM public.profiles p
  WHERE p.user_id = ANY(_ids) LIMIT 200
$$;

CREATE OR REPLACE FUNCTION public.get_points_leaderboard(_limit integer DEFAULT 10)
RETURNS TABLE(user_id uuid, username text, avatar_url text, points integer, level integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.user_id, p.username, p.avatar_url, p.points, p.level FROM public.profiles p
  ORDER BY p.points DESC LIMIT LEAST(GREATEST(_limit,1),100)
$$;

CREATE OR REPLACE FUNCTION public.get_my_points_rank()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (COUNT(*) + 1)::int FROM public.profiles
  WHERE points > (SELECT points FROM public.profiles WHERE user_id = auth.uid())
$$;

-- GAME SESSIONS: no public reads
DROP POLICY IF EXISTS "Anyone can view game sessions for stats" ON public.game_sessions;

CREATE OR REPLACE FUNCTION public.get_game_play_count(_game_id text)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COUNT(*) FROM public.game_sessions WHERE game_id = _game_id
$$;

CREATE OR REPLACE FUNCTION public.get_game_leaderboard(_game_id text, _limit integer DEFAULT 10)
RETURNS TABLE(user_id uuid, username text, avatar_url text, score integer, played_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.user_id, p.username, p.avatar_url, s.score, s.played_at
  FROM public.game_sessions s LEFT JOIN public.profiles p ON p.user_id = s.user_id
  WHERE s.game_id = _game_id
  ORDER BY s.score DESC LIMIT LEAST(GREATEST(_limit,1),50)
$$;

CREATE OR REPLACE FUNCTION public.get_my_game_rank(_game_id text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE best int; higher int;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NULL; END IF;
  SELECT MAX(score) INTO best FROM public.game_sessions WHERE game_id = _game_id AND user_id = auth.uid();
  IF best IS NULL THEN RETURN NULL; END IF;
  SELECT COUNT(*) INTO higher FROM public.game_sessions WHERE game_id = _game_id AND score > best;
  RETURN jsonb_build_object('score', best, 'rank', higher + 1);
END $$;

-- GAME STATE (shared Push the Rock board): writes only via validated function
DROP POLICY IF EXISTS "Authenticated users can update game state" ON public.game_state;

CREATE OR REPLACE FUNCTION public.update_rock_state(_updates jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  UPDATE public.game_state SET
    rock_col = COALESCE((_updates->>'rock_col')::int, rock_col),
    rock_row = COALESCE((_updates->>'rock_row')::int, rock_row),
    total_pushes = COALESCE((_updates->>'total_pushes')::int, total_pushes),
    last_push_time = COALESCE((_updates->>'last_push_time')::timestamptz, last_push_time),
    bomb_start_time = CASE WHEN _updates ? 'bomb_start_time' THEN (_updates->>'bomb_start_time')::timestamptz ELSE bomb_start_time END,
    idle_limit = COALESCE((_updates->>'idle_limit')::int, idle_limit),
    destroyed_cells = CASE WHEN _updates ? 'destroyed_cells' THEN ARRAY(SELECT jsonb_array_elements_text(_updates->'destroyed_cells')) ELSE destroyed_cells END,
    polluted_cells = CASE WHEN _updates ? 'polluted_cells' THEN ARRAY(SELECT jsonb_array_elements_text(_updates->'polluted_cells')) ELSE polluted_cells END,
    game_over = COALESCE((_updates->>'game_over')::boolean, game_over),
    updated_at = now()
  WHERE id = 1;
END $$;

-- ZOO RESIDENTS: own/adopted rows only; adoptable list via function; adoption only via adopt_shelter_pet
DROP POLICY IF EXISTS "Anyone authenticated can view zoo residents" ON public.zoo_residents;
DROP POLICY IF EXISTS "Adopters can claim residents" ON public.zoo_residents;
CREATE POLICY "Owners and adopters view residents" ON public.zoo_residents FOR SELECT TO authenticated
  USING (auth.uid() = original_owner_id OR auth.uid() = adopted_by);

CREATE OR REPLACE FUNCTION public.get_adoptable_residents(_limit integer DEFAULT 40)
RETURNS TABLE(id uuid, species text, emoji text, name text, rarity text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.id, r.species, r.emoji, r.name, r.rarity FROM public.zoo_residents r
  WHERE auth.uid() IS NOT NULL AND r.rescued_at IS NULL AND r.adopted_by IS NULL AND r.original_owner_id <> auth.uid()
  ORDER BY r.arrived_at DESC LIMIT LEAST(GREATEST(_limit,1),100)
$$;

-- NSFW: hide who flagged; expose only flagged game ids
DROP POLICY IF EXISTS "Anyone can view nsfw games list" ON public.nsfw_games;
CREATE OR REPLACE FUNCTION public.get_nsfw_game_ids()
RETURNS SETOF text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT game_id FROM public.nsfw_games
$$;

-- PUSH LOG: own rows only
DROP POLICY IF EXISTS "Anyone can view push log" ON public.push_log;
CREATE POLICY "Users view own pushes" ON public.push_log FOR SELECT TO authenticated USING (auth.uid() = user_id);
ALTER TABLE public.push_log ALTER COLUMN user_id SET DEFAULT auth.uid();

-- CHALLENGE ATTEMPTS: signed-in owners insert their own; public board via function
DROP POLICY IF EXISTS "Anyone can insert attempts" ON public.challenge_attempts;
DROP POLICY IF EXISTS "Anyone can view attempts" ON public.challenge_attempts;
ALTER TABLE public.challenge_attempts ALTER COLUMN user_id SET DEFAULT auth.uid();
CREATE POLICY "Users insert own attempts" ON public.challenge_attempts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users view own attempts" ON public.challenge_attempts FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.get_challenge_attempts(_challenge_id uuid)
RETURNS TABLE(id uuid, display_name text, score integer, played_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.id, a.display_name, a.score, a.played_at FROM public.challenge_attempts a
  WHERE a.challenge_id = _challenge_id ORDER BY a.score DESC LIMIT 20
$$;

GRANT EXECUTE ON FUNCTION public.get_public_profiles(uuid[]), public.get_points_leaderboard(integer),
  public.get_game_play_count(text), public.get_game_leaderboard(text, integer),
  public.get_challenge_attempts(uuid), public.get_nsfw_game_ids() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_points_rank(), public.get_my_game_rank(text),
  public.update_rock_state(jsonb), public.get_adoptable_residents(integer) TO authenticated;