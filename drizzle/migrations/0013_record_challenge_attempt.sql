CREATE OR REPLACE FUNCTION public.record_challenge_attempt(_challenge_id uuid, _score integer, _display_name text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid; _status text; _n int;
BEGIN
  IF _score IS NULL OR _score < 0 OR _score > 100000000 THEN RAISE EXCEPTION 'invalid score'; END IF;
  SELECT status INTO _status FROM public.challenges WHERE id = _challenge_id;
  IF _status IS NULL OR _status NOT IN ('open','accepted') THEN RAISE EXCEPTION 'challenge not open'; END IF;
  SELECT count(*) INTO _n FROM public.challenge_attempts WHERE challenge_id = _challenge_id;
  IF _n >= 200 THEN RAISE EXCEPTION 'too many attempts'; END IF;
  INSERT INTO public.challenge_attempts(challenge_id, user_id, display_name, score)
  VALUES (_challenge_id, auth.uid(), left(coalesce(nullif(trim(_display_name),''),'Guest'), 24), _score)
  RETURNING id INTO _id;
  RETURN _id;
END $$;
GRANT EXECUTE ON FUNCTION public.record_challenge_attempt(uuid, integer, text) TO anon, authenticated;