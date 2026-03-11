
-- Add last_played_at column to profiles
ALTER TABLE public.profiles ADD COLUMN last_played_at date;

-- Replace the trigger function with real daily streak logic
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
  
  -- Streak logic: only update if not already played today
  IF prev_played IS NULL OR prev_played < today_date THEN
    IF prev_played = today_date - 1 THEN
      -- Played yesterday: increment streak
      new_streak := COALESCE(new_streak, 0) + 1;
    ELSE
      -- First play or missed a day: reset to 1
      new_streak := 1;
    END IF;
  END IF;
  -- If prev_played = today_date, streak stays the same (already counted today)

  new_points := COALESCE(current_points, 0) + NEW.score;
  new_level := GREATEST(1, (new_points / 1000) + 1);
  gems_earned := GREATEST(1, NEW.score / 100);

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
