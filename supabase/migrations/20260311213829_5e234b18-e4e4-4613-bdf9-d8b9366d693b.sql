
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
BEGIN
  SELECT points INTO current_points FROM public.profiles WHERE user_id = NEW.user_id;
  new_points := COALESCE(current_points, 0) + NEW.score;
  new_level := GREATEST(1, (new_points / 1000) + 1);
  
  -- Award gems: 1 gem per 100 score, minimum 1 gem per game
  gems_earned := GREATEST(1, NEW.score / 100);

  UPDATE public.profiles
  SET points = new_points,
      level = new_level,
      streak = streak + 1,
      gems = gems + gems_earned,
      updated_at = now()
  WHERE user_id = NEW.user_id;

  RETURN NEW;
END;
$function$;
