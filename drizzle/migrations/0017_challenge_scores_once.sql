CREATE OR REPLACE FUNCTION public.lock_challenge_scores()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.challenger_score IS NOT NULL AND NEW.challenger_score IS DISTINCT FROM OLD.challenger_score THEN
    RAISE EXCEPTION 'This duel score was already played and locked';
  END IF;
  IF OLD.opponent_score IS NOT NULL AND NEW.opponent_score IS DISTINCT FROM OLD.opponent_score THEN
    RAISE EXCEPTION 'This duel score was already played and locked';
  END IF;
  IF OLD.status IN ('completed','cancelled','expired') AND (NEW.challenger_score IS DISTINCT FROM OLD.challenger_score OR NEW.opponent_score IS DISTINCT FROM OLD.opponent_score) THEN
    RAISE EXCEPTION 'This duel is already settled';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_lock_challenge_scores ON public.challenges;
CREATE TRIGGER trg_lock_challenge_scores BEFORE UPDATE ON public.challenges
FOR EACH ROW EXECUTE FUNCTION public.lock_challenge_scores();