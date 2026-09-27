CREATE OR REPLACE FUNCTION public.resolve_challenge(challenge_id uuid)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE c record; w uuid; prize int;
BEGIN
  SELECT * INTO c FROM public.challenges WHERE id = challenge_id FOR UPDATE;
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
  UPDATE public.profiles SET gems = gems + prize, points = points + 50, updated_at = now() WHERE user_id = w;
  UPDATE public.home_pets
     SET games_played_count = COALESCE(games_played_count,0) + 2,
         happiness_value = 100, happiness_updated_at = now()
   WHERE user_id = w AND is_active = true AND seized_at IS NULL;
END;
$function$;