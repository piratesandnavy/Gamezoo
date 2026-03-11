
CREATE OR REPLACE FUNCTION public.update_profile_on_session()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  current_points integer;
  new_points integer;
  new_level integer;
BEGIN
  SELECT points INTO current_points FROM public.profiles WHERE user_id = NEW.user_id;
  new_points := COALESCE(current_points, 0) + NEW.score;
  new_level := GREATEST(1, (new_points / 1000) + 1);

  UPDATE public.profiles
  SET points = new_points,
      level = new_level,
      streak = streak + 1,
      updated_at = now()
  WHERE user_id = NEW.user_id;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_game_session_insert
  AFTER INSERT ON public.game_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_profile_on_session();
