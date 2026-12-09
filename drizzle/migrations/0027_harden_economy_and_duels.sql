-- ============ PROFILES: protected fields ============
CREATE OR REPLACE FUNCTION public.guard_profile_protected_fields()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- Server-side code (definer functions, service role, migrations) is trusted.
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.subscription_tier := 'free';
    NEW.is_subscribed := false;
    NEW.gems := LEAST(COALESCE(NEW.gems, 0), 50);
    NEW.points := 0; NEW.level := 1; NEW.streak := 0;
    RETURN NEW;
  END IF;
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF NEW.user_id IS DISTINCT FROM OLD.user_id THEN RAISE EXCEPTION 'Profile owner cannot be changed'; END IF;
  IF NEW.subscription_tier IS DISTINCT FROM OLD.subscription_tier OR NEW.is_subscribed IS DISTINCT FROM OLD.is_subscribed THEN
    RAISE EXCEPTION 'Plans can only be changed through checkout';
  END IF;
  IF NEW.gems > OLD.gems THEN RAISE EXCEPTION 'Gems can only be awarded by the game server'; END IF;
  IF NEW.gems < 0 THEN RAISE EXCEPTION 'Not enough gems'; END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_profile_protected_fields_trigger ON public.profiles;
CREATE TRIGGER guard_profile_protected_fields_trigger
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_protected_fields();

-- ============ GAME SESSIONS: server-side gem caps ============
CREATE OR REPLACE FUNCTION public.update_profile_on_session()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  current_points integer;
  new_points integer;
  new_level integer;
  gems_earned integer;
  used_game integer;
  used_total integer;
  prev_played date;
  today_date date;
  new_streak integer;
BEGIN
  SELECT points, streak, last_played_at
  INTO current_points, new_streak, prev_played
  FROM public.profiles WHERE user_id = NEW.user_id FOR UPDATE;

  today_date := CURRENT_DATE;

  IF prev_played IS NULL OR prev_played < today_date THEN
    IF prev_played = today_date - 1 THEN
      new_streak := COALESCE(new_streak, 0) + 1;
    ELSE
      new_streak := 1;
    END IF;
  END IF;

  new_points := COALESCE(current_points, 0) + GREATEST(0, LEAST(NEW.score, 100000000));
  new_level := GREATEST(1, (new_points / 1000) + 1);

  -- The client proposes gems; the server enforces hard ceilings:
  -- 50 per run, 100 per game and 500 overall per rolling 24 hours
  -- (twice the local-day caps, so honest play across midnight is never clipped).
  gems_earned := LEAST(50, GREATEST(0, COALESCE((NEW.metadata->>'gems_awarded')::int, NEW.score / 100)));

  SELECT
    COALESCE(SUM(LEAST(50, GREATEST(0, COALESCE((s.metadata->>'gems_awarded')::int, s.score / 100)))) FILTER (WHERE s.game_id = NEW.game_id), 0),
    COALESCE(SUM(LEAST(50, GREATEST(0, COALESCE((s.metadata->>'gems_awarded')::int, s.score / 100)))), 0)
  INTO used_game, used_total
  FROM public.game_sessions s
  WHERE s.user_id = NEW.user_id AND s.id <> NEW.id AND s.played_at > now() - interval '24 hours';

  gems_earned := GREATEST(0, LEAST(gems_earned, 100 - used_game, 500 - used_total));

  UPDATE public.profiles
  SET points = new_points,
      level = new_level,
      streak = new_streak,
      gems = gems + gems_earned,
      last_played_at = today_date,
      updated_at = now()
  WHERE user_id = NEW.user_id;

  RETURN NEW;
END;
$function$;

-- ============ CHALLENGES ============
CREATE OR REPLACE FUNCTION public.create_challenge(
  _game_id text, _wager integer, _slug text, _score integer DEFAULT NULL,
  _message text DEFAULT NULL, _wager_label text DEFAULT NULL, _difficulty text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); bal int; new_id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _game_id IS NULL OR btrim(_game_id) = '' OR length(_game_id) > 100 THEN RAISE EXCEPTION 'Invalid game'; END IF;
  IF _wager IS NULL OR _wager < 0 OR _wager > 1000 THEN RAISE EXCEPTION 'Invalid wager'; END IF;
  IF _score IS NOT NULL AND (_score < 0 OR _score > 100000000) THEN RAISE EXCEPTION 'Invalid score'; END IF;
  SELECT gems INTO bal FROM public.profiles WHERE user_id = _uid FOR UPDATE;
  IF COALESCE(bal, 0) < _wager THEN RAISE EXCEPTION 'Not enough gems'; END IF;
  UPDATE public.profiles SET gems = gems - _wager, updated_at = now() WHERE user_id = _uid;
  INSERT INTO public.challenges (challenger_id, game_id, wager_gems, challenge_slug, challenger_score, challenger_message, wager_label, difficulty)
  VALUES (_uid, _game_id, _wager, NULLIF(left(btrim(COALESCE(_slug, '')), 120), ''), _score,
          NULLIF(left(COALESCE(_message, ''), 280), ''), NULLIF(left(COALESCE(_wager_label, ''), 120), ''), _difficulty)
  RETURNING id INTO new_id;
  RETURN new_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_challenge(text, integer, text, integer, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_challenge(text, integer, text, integer, text, text, text) TO authenticated, service_role;

DROP POLICY IF EXISTS "Users can create challenges" ON public.challenges;

CREATE OR REPLACE FUNCTION public.guard_challenge_updates()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF (to_jsonb(NEW) - 'challenger_score' - 'opponent_score') IS DISTINCT FROM (to_jsonb(OLD) - 'challenger_score' - 'opponent_score') THEN
    RAISE EXCEPTION 'Only your own duel score can be changed';
  END IF;
  IF NEW.challenger_score IS DISTINCT FROM OLD.challenger_score
     AND (auth.uid() IS DISTINCT FROM OLD.challenger_id OR OLD.status NOT IN ('open', 'accepted')
          OR NEW.challenger_score IS NULL OR NEW.challenger_score < 0 OR NEW.challenger_score > 100000000) THEN
    RAISE EXCEPTION 'You cannot set this duel score';
  END IF;
  IF NEW.opponent_score IS DISTINCT FROM OLD.opponent_score
     AND (auth.uid() IS DISTINCT FROM OLD.opponent_id OR OLD.status <> 'accepted'
          OR NEW.opponent_score IS NULL OR NEW.opponent_score < 0 OR NEW.opponent_score > 100000000) THEN
    RAISE EXCEPTION 'You cannot set this duel score';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_challenge_updates ON public.challenges;
CREATE TRIGGER trg_guard_challenge_updates BEFORE UPDATE ON public.challenges
FOR EACH ROW EXECUTE FUNCTION public.guard_challenge_updates();

CREATE OR REPLACE FUNCTION public.cancel_challenge(challenge_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  c record;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO c FROM public.challenges WHERE id = challenge_id FOR UPDATE;
  IF c IS NULL THEN RAISE EXCEPTION 'Challenge not found'; END IF;
  IF c.status IS DISTINCT FROM 'open' THEN RAISE EXCEPTION 'Can only cancel open challenges'; END IF;
  IF c.challenger_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Only the challenger can cancel'; END IF;
  UPDATE public.profiles SET gems = gems + c.wager_gems WHERE user_id = c.challenger_id;
  UPDATE public.challenges SET status = 'cancelled' WHERE id = challenge_id;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.cancel_challenge(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_challenge(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.resolve_challenge(challenge_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE c record; w uuid; l uuid; prize int; rw int; rl int; delta int;
BEGIN
  SELECT * INTO c FROM public.challenges WHERE id = challenge_id FOR UPDATE;
  IF c IS NULL THEN RETURN; END IF;
  -- Only the two duelists (or trusted server code) may settle a duel.
  IF COALESCE(auth.role(), '') <> 'service_role'
     AND (auth.uid() IS NULL OR (auth.uid() IS DISTINCT FROM c.challenger_id AND auth.uid() IS DISTINCT FROM c.opponent_id)) THEN
    RAISE EXCEPTION 'Only a duel participant can settle this duel';
  END IF;
  IF c.status != 'accepted' THEN RETURN; END IF;
  IF c.challenger_score IS NULL OR c.opponent_score IS NULL THEN RETURN; END IF;
  IF c.challenger_score = c.opponent_score THEN
    UPDATE public.challenges SET status = 'completed' WHERE id = challenge_id;
    UPDATE public.profiles SET gems = gems + c.wager_gems, points = points + 15 WHERE user_id IN (c.challenger_id, c.opponent_id);
    RETURN;
  END IF;
  w := CASE WHEN c.challenger_score > c.opponent_score THEN c.challenger_id ELSE c.opponent_id END;
  l := CASE WHEN w = c.challenger_id THEN c.opponent_id ELSE c.challenger_id END;
  prize := c.wager_gems * 2 + FLOOR(c.wager_gems * 2 * public.pet_stage_duel_bonus(w));
  UPDATE public.challenges SET status = 'completed', winner_id = w WHERE id = challenge_id;
  UPDATE public.profiles SET gems = gems + prize, points = points + 50, updated_at = now() WHERE user_id = w;
  SELECT duel_rating INTO rw FROM public.home_pets WHERE user_id = w AND is_active = true ORDER BY awakened_at DESC LIMIT 1;
  SELECT duel_rating INTO rl FROM public.home_pets WHERE user_id = l AND is_active = true ORDER BY awakened_at DESC LIMIT 1;
  rw := COALESCE(rw, 1000); rl := COALESCE(rl, 1000);
  delta := GREATEST(4, ROUND(32 * (1 - 1 / (1 + power(10, (rl - rw) / 400.0))))::int);
  -- Active pet represents the player regardless of shelter/exhibit status (matches get_challenger_pet)
  UPDATE public.home_pets
     SET games_played_count = COALESCE(games_played_count,0) + 2,
         bond_level = LEAST(100, COALESCE(bond_level,1) + 1),
         duel_rating = duel_rating + delta,
         happiness_value = 100, happiness_updated_at = now(),
         mutation_traits = COALESCE(mutation_traits,'{}'::jsonb) || jsonb_build_object(
           'duelWins', COALESCE((mutation_traits->>'duelWins')::int,0) + 1,
           'duelPower', COALESCE((mutation_traits->>'duelPower')::int,0) + 5,
           'lastDuelPrize', prize, 'lastRatingDelta', delta)
   WHERE user_id = w AND is_active = true;
  IF l IS NOT NULL THEN
    UPDATE public.profiles SET points = points + 10, updated_at = now() WHERE user_id = l;
    UPDATE public.home_pets
       SET duel_rating = GREATEST(0, duel_rating - delta),
           mutation_traits = COALESCE(mutation_traits, '{}'::jsonb)
             || jsonb_build_object('wounded', true, 'woundedAt', now(), 'woundedBy', w, 'woundChallenge', challenge_id,
                                   'duelLosses', COALESCE((mutation_traits->>'duelLosses')::int,0) + 1,
                                   'lastRatingDelta', -delta)
     WHERE user_id = l AND is_active = true;
  END IF;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.resolve_challenge(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolve_challenge(uuid) TO authenticated, service_role;

-- ============ STORE: purchases and cosmetics ============
CREATE OR REPLACE FUNCTION public.purchase_store_item(_item_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); it record; bal int;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO it FROM public.gem_store_items WHERE id = _item_id;
  IF it IS NULL OR NOT it.is_active OR (it.available_until IS NOT NULL AND it.available_until < now()) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Item unavailable');
  END IF;
  SELECT gems INTO bal FROM public.profiles WHERE user_id = _uid FOR UPDATE;
  IF COALESCE(bal, 0) < it.cost THEN RETURN jsonb_build_object('success', false, 'error', 'Not enough gems'); END IF;
  IF it.category = 'cosmetic' AND EXISTS (
    SELECT 1 FROM public.user_purchases WHERE user_id = _uid AND item_id = _item_id AND session_id IS NULL) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Already owned');
  END IF;
  UPDATE public.profiles SET gems = gems - it.cost, updated_at = now() WHERE user_id = _uid;
  INSERT INTO public.user_purchases (user_id, item_id, gems_spent) VALUES (_uid, _item_id, it.cost);
  RETURN jsonb_build_object('success', true, 'gems', bal - it.cost);
END $$;
REVOKE EXECUTE ON FUNCTION public.purchase_store_item(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purchase_store_item(uuid) TO authenticated, service_role;

-- The Pet Spa gift ribbon is a free reward; it is the only item granted without payment.
CREATE OR REPLACE FUNCTION public.claim_spa_ribbon()
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _item uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT id INTO _item FROM public.gem_store_items WHERE metadata->>'overlay' = 'ribbon' ORDER BY created_at LIMIT 1;
  IF _item IS NULL THEN RETURN NULL; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.user_purchases WHERE user_id = _uid AND item_id = _item) THEN
    INSERT INTO public.user_purchases (user_id, item_id, gems_spent) VALUES (_uid, _item, 0);
  END IF;
  RETURN _item;
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_spa_ribbon() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_spa_ribbon() TO authenticated, service_role;

DROP POLICY IF EXISTS "Users can insert own purchases" ON public.user_purchases;

DROP POLICY IF EXISTS "Users can insert own cosmetics" ON public.user_active_cosmetics;
DROP POLICY IF EXISTS "Users can update own cosmetics" ON public.user_active_cosmetics;
CREATE POLICY "Users can equip owned cosmetics" ON public.user_active_cosmetics
FOR INSERT TO authenticated
WITH CHECK ((select auth.uid()) = user_id AND EXISTS (
  SELECT 1 FROM public.user_purchases p WHERE p.user_id = (select auth.uid()) AND p.item_id = user_active_cosmetics.item_id));
CREATE POLICY "Users can re-equip owned cosmetics" ON public.user_active_cosmetics
FOR UPDATE TO authenticated
USING ((select auth.uid()) = user_id)
WITH CHECK ((select auth.uid()) = user_id AND EXISTS (
  SELECT 1 FROM public.user_purchases p WHERE p.user_id = (select auth.uid()) AND p.item_id = user_active_cosmetics.item_id));

-- ============ REFERRALS ============
DROP POLICY IF EXISTS "Users can insert referral for themselves" ON public.referrals;
CREATE POLICY "Users can insert referral for themselves" ON public.referrals
FOR INSERT TO authenticated
WITH CHECK ((select auth.uid()) = referred_id AND referrer_id <> (select auth.uid()));

CREATE OR REPLACE FUNCTION public.claim_referral_milestone(_milestone integer, _reward_text text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _gems int; _n int;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  _gems := CASE _milestone WHEN 1 THEN 50 WHEN 3 THEN 0 WHEN 5 THEN 500 WHEN 10 THEN 1000
                           WHEN 25 THEN 5000 WHEN 50 THEN 15000 WHEN 100 THEN 50000 END;
  IF _gems IS NULL THEN RAISE EXCEPTION 'Unknown milestone'; END IF;
  SELECT count(*) INTO _n FROM public.referrals WHERE referrer_id = _uid AND referred_id <> _uid;
  IF _n < _milestone THEN RAISE EXCEPTION 'Milestone not reached'; END IF;
  INSERT INTO public.referral_milestone_claims (user_id, milestone_count, reward_text)
  VALUES (_uid, _milestone, left(COALESCE(_reward_text, ''), 60))
  ON CONFLICT (user_id, milestone_count) DO NOTHING;
  IF NOT FOUND THEN RETURN jsonb_build_object('claimed', false, 'reason', 'already'); END IF;
  IF _gems > 0 THEN UPDATE public.profiles SET gems = gems + _gems, updated_at = now() WHERE user_id = _uid; END IF;
  RETURN jsonb_build_object('claimed', true, 'gems', _gems);
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_referral_milestone(integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_referral_milestone(integer, text) TO authenticated, service_role;

DROP POLICY IF EXISTS "Users can insert own milestone claims" ON public.referral_milestone_claims;

-- ============ SUGGESTION + BUG REPORT REWARDS ============
ALTER TABLE public.game_suggestions ADD COLUMN IF NOT EXISTS user_id uuid DEFAULT auth.uid();
ALTER TABLE public.game_suggestions ADD COLUMN IF NOT EXISTS reward_claimed_at timestamptz;
ALTER TABLE public.bug_reports ADD COLUMN IF NOT EXISTS reward_claimed_at timestamptz;
CREATE INDEX IF NOT EXISTS game_suggestions_user_id_idx ON public.game_suggestions (user_id);

DROP POLICY IF EXISTS "Anyone can submit a valid suggestion" ON public.game_suggestions;
CREATE POLICY "Anyone can submit a valid suggestion" ON public.game_suggestions
FOR INSERT TO anon, authenticated
WITH CHECK (
  char_length(btrim(name)) >= 1 AND char_length(btrim(name)) <= 100
  AND char_length(email) >= 3 AND char_length(email) <= 255
  AND email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
  AND char_length(btrim(idea)) >= 1 AND char_length(btrim(idea)) <= 2000
  AND user_id IS NOT DISTINCT FROM (select auth.uid())
  AND reward_claimed_at IS NULL);

CREATE OR REPLACE FUNCTION public.claim_suggestion_reward()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  PERFORM 1 FROM public.profiles WHERE user_id = _uid FOR UPDATE;
  IF (SELECT count(*) FROM public.game_suggestions WHERE user_id = _uid AND reward_claimed_at > now() - interval '24 hours') >= 3 THEN
    RETURN jsonb_build_object('claimed', false, 'reason', 'daily_limit');
  END IF;
  SELECT id INTO _id FROM public.game_suggestions WHERE user_id = _uid AND reward_claimed_at IS NULL ORDER BY created_at LIMIT 1;
  IF _id IS NULL THEN RETURN jsonb_build_object('claimed', false, 'reason', 'nothing_to_claim'); END IF;
  UPDATE public.game_suggestions SET reward_claimed_at = now() WHERE id = _id;
  UPDATE public.profiles SET gems = gems + 10, updated_at = now() WHERE user_id = _uid;
  RETURN jsonb_build_object('claimed', true, 'gems', 10);
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_suggestion_reward() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_suggestion_reward() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.claim_bug_report_reward()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _id uuid;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  PERFORM 1 FROM public.profiles WHERE user_id = _uid FOR UPDATE;
  IF (SELECT count(*) FROM public.bug_reports WHERE user_id = _uid AND reward_claimed_at > now() - interval '24 hours') >= 3 THEN
    RETURN jsonb_build_object('claimed', false, 'reason', 'daily_limit');
  END IF;
  SELECT id INTO _id FROM public.bug_reports WHERE user_id = _uid AND reward_claimed_at IS NULL
    AND created_at > now() - interval '1 hour' ORDER BY created_at LIMIT 1;
  IF _id IS NULL THEN RETURN jsonb_build_object('claimed', false, 'reason', 'nothing_to_claim'); END IF;
  UPDATE public.bug_reports SET reward_claimed_at = now() WHERE id = _id;
  UPDATE public.profiles SET gems = gems + 5, updated_at = now() WHERE user_id = _uid;
  RETURN jsonb_build_object('claimed', true, 'gems', 5);
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_bug_report_reward() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_bug_report_reward() TO authenticated, service_role;

DROP POLICY IF EXISTS "Authenticated users can insert bug reports" ON public.bug_reports;
CREATE POLICY "Authenticated users can insert bug reports" ON public.bug_reports
FOR INSERT TO authenticated
WITH CHECK ((select auth.uid()) = user_id AND status = 'new'
  AND COALESCE(admin_notes, '') = '' AND COALESCE(admin_response, '') = '' AND reward_claimed_at IS NULL);

-- ============ COMMUNITY GAMES ============
DROP POLICY IF EXISTS "Users can create community games" ON public.community_games;
CREATE POLICY "Users can create community games" ON public.community_games
FOR INSERT TO authenticated
WITH CHECK ((select auth.uid()) = creator_id AND status = 'pending' AND COALESCE(admin_notes, '') = '' AND plays = 0);

CREATE OR REPLACE FUNCTION public.guard_community_game_updates()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::app_role) THEN RETURN NEW; END IF;
  IF NEW.status IS DISTINCT FROM OLD.status OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
     OR NEW.creator_id IS DISTINCT FROM OLD.creator_id OR NEW.plays IS DISTINCT FROM OLD.plays
     OR NEW.html_code IS DISTINCT FROM OLD.html_code THEN
    RAISE EXCEPTION 'Only an admin can review or change a published game';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_community_game_updates ON public.community_games;
CREATE TRIGGER trg_guard_community_game_updates BEFORE UPDATE ON public.community_games
FOR EACH ROW EXECUTE FUNCTION public.guard_community_game_updates();

-- ============ COLLECTIBLES ============
CREATE OR REPLACE FUNCTION public.guard_collectible_writes()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.game_id LIKE 'prestige-%' OR NEW.game_id = 'ultra-conjure' THEN
      RAISE EXCEPTION 'This card can only be granted by the game server';
    END IF;
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - 'name') IS DISTINCT FROM (to_jsonb(OLD) - 'name') THEN
    RAISE EXCEPTION 'Only the card name can be changed';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_collectible_writes ON public.collectibles;
CREATE TRIGGER trg_guard_collectible_writes BEFORE INSERT OR UPDATE ON public.collectibles
FOR EACH ROW EXECUTE FUNCTION public.guard_collectible_writes();

-- ============ PUSH SUBSCRIPTIONS ============
DROP POLICY IF EXISTS "Users can insert own subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can insert own subscriptions" ON public.push_subscriptions
FOR INSERT TO authenticated
WITH CHECK ((select auth.uid()) = user_id AND char_length(endpoint) <= 2048
  AND endpoint ~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)/');

-- ============ AVATARS: no public file listing ============
DROP POLICY IF EXISTS "Avatars public read" ON storage.objects;
CREATE POLICY "Users read own avatar files" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);