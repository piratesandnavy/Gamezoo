ALTER TABLE public.home_pets ADD COLUMN IF NOT EXISTS exhibit_since timestamptz;

CREATE OR REPLACE FUNCTION public.start_pet_exhibit(_pet_id uuid)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ts timestamptz := now();
BEGIN
  UPDATE public.home_pets SET exhibit_since = ts
  WHERE id = _pet_id AND user_id = auth.uid() AND seized_at IS NULL AND exhibit_since IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Cannot exhibit this pet'; END IF;
  RETURN ts;
END $$;

-- 3 gems/hour, capped at 24h (72 gems). end_exhibit=true brings the pet home.
CREATE OR REPLACE FUNCTION public.collect_pet_exhibit(_pet_id uuid, _end boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE since timestamptz; hrs numeric; earned int;
BEGIN
  SELECT exhibit_since INTO since FROM public.home_pets
  WHERE id = _pet_id AND user_id = auth.uid() FOR UPDATE;
  IF since IS NULL THEN RAISE EXCEPTION 'Pet is not on exhibit'; END IF;
  hrs := LEAST(24, EXTRACT(EPOCH FROM (now() - since)) / 3600);
  earned := FLOOR(hrs * 3);
  UPDATE public.profiles SET gems = gems + earned, updated_at = now() WHERE user_id = auth.uid();
  UPDATE public.home_pets SET exhibit_since = CASE WHEN _end THEN NULL ELSE now() END WHERE id = _pet_id;
  RETURN jsonb_build_object('earned', earned, 'ended', _end);
END $$;

GRANT EXECUTE ON FUNCTION public.start_pet_exhibit(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.collect_pet_exhibit(uuid, boolean) TO authenticated;