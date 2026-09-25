CREATE OR REPLACE FUNCTION public.pet_stage_exhibit_rate(_stage text)
RETURNS int LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE _stage WHEN 'bonded' THEN 5 WHEN 'playful' THEN 4 ELSE 3 END
$$;

CREATE OR REPLACE FUNCTION public.pet_stage_duel_bonus(_user_id uuid)
RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT COALESCE((SELECT CASE stage WHEN 'bonded' THEN 0.2 WHEN 'playful' THEN 0.1 ELSE 0 END
    FROM public.home_pets WHERE user_id = _user_id AND is_active = true AND seized_at IS NULL
    ORDER BY awakened_at DESC LIMIT 1), 0)
$$;

CREATE OR REPLACE FUNCTION public.collect_pet_exhibit(_pet_id uuid, _end boolean DEFAULT false)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE since timestamptz; st text; hrs numeric; rate int; earned int;
BEGIN
  SELECT exhibit_since, stage INTO since, st FROM public.home_pets
  WHERE id = _pet_id AND user_id = auth.uid() FOR UPDATE;
  IF since IS NULL THEN RAISE EXCEPTION 'Pet is not on exhibit'; END IF;
  rate := public.pet_stage_exhibit_rate(st);
  hrs := LEAST(24, EXTRACT(EPOCH FROM (now() - since)) / 3600);
  earned := FLOOR(hrs * rate);
  UPDATE public.profiles SET gems = gems + earned, updated_at = now() WHERE user_id = auth.uid();
  UPDATE public.home_pets SET exhibit_since = CASE WHEN _end THEN NULL ELSE now() END WHERE id = _pet_id;
  RETURN jsonb_build_object('earned', earned, 'ended', _end, 'rate', rate);
END $function$;

CREATE OR REPLACE FUNCTION public.resolve_challenge(challenge_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE c record; w uuid; prize int;
BEGIN
  SELECT * INTO c FROM public.challenges WHERE id = challenge_id;
  IF c IS NULL OR c.status != 'accepted' THEN RETURN; END IF;
  IF c.challenger_score IS NULL OR c.opponent_score IS NULL THEN RETURN; END IF;

  IF c.challenger_score = c.opponent_score THEN
    UPDATE public.challenges SET status = 'completed' WHERE id = challenge_id;
    UPDATE public.profiles SET gems = gems + c.wager_gems WHERE user_id = c.challenger_id;
    UPDATE public.profiles SET gems = gems + c.wager_gems WHERE user_id = c.opponent_id;
    RETURN;
  END IF;

  w := CASE WHEN c.challenger_score > c.opponent_score THEN c.challenger_id ELSE c.opponent_id END;
  prize := c.wager_gems * 2 + FLOOR(c.wager_gems * 2 * public.pet_stage_duel_bonus(w));
  UPDATE public.challenges SET status = 'completed', winner_id = w WHERE id = challenge_id;
  UPDATE public.profiles SET gems = gems + prize WHERE user_id = w;
END;
$function$;