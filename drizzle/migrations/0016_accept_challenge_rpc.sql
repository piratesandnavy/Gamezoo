CREATE OR REPLACE FUNCTION public.accept_challenge(_challenge_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); c record; bal int;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO c FROM public.challenges WHERE id = _challenge_id FOR UPDATE;
  IF c IS NULL THEN RAISE EXCEPTION 'Challenge not found'; END IF;
  IF c.opponent_id = _uid AND c.status = 'accepted' THEN RETURN jsonb_build_object('accepted', true, 'already', true); END IF;
  IF c.status <> 'open' OR c.opponent_id IS NOT NULL THEN RAISE EXCEPTION 'Challenge is no longer open'; END IF;
  IF c.expires_at < now() THEN RAISE EXCEPTION 'Challenge expired'; END IF;
  IF c.challenger_id = _uid THEN RAISE EXCEPTION 'Cannot accept your own challenge'; END IF;
  SELECT gems INTO bal FROM public.profiles WHERE user_id = _uid FOR UPDATE;
  IF COALESCE(bal,0) < c.wager_gems THEN RAISE EXCEPTION 'Need % gems', c.wager_gems; END IF;
  UPDATE public.profiles SET gems = gems - c.wager_gems, updated_at = now() WHERE user_id = _uid;
  UPDATE public.challenges SET opponent_id = _uid, status = 'accepted' WHERE id = _challenge_id;
  RETURN jsonb_build_object('accepted', true, 'wager', c.wager_gems);
END $$;
REVOKE ALL ON FUNCTION public.accept_challenge(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_challenge(uuid) TO authenticated;