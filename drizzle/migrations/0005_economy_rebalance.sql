DROP FUNCTION IF EXISTS public.pet_stage_exhibit_rate(text) CASCADE;
CREATE FUNCTION public.pet_stage_exhibit_rate(_stage text)
 RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT CASE _stage WHEN 'bonded' THEN 2 WHEN 'playful' THEN 1.5 ELSE 1 END::numeric $$;

CREATE OR REPLACE FUNCTION public.collect_pet_exhibit(_pet_id uuid, _end boolean DEFAULT false)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE since timestamptz; st text; hrs numeric; rate numeric; earned int;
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
END $$;

CREATE OR REPLACE FUNCTION public.buy_pet_treat_pack(_pet_id uuid)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE bal int; cost int := 30;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.home_pets WHERE id = _pet_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Pet not found';
  END IF;
  SELECT gems INTO bal FROM public.profiles WHERE user_id = auth.uid() FOR UPDATE;
  IF COALESCE(bal,0) < cost THEN RAISE EXCEPTION 'Need % gems', cost; END IF;
  UPDATE public.profiles SET gems = gems - cost, updated_at = now() WHERE user_id = auth.uid();
  UPDATE public.home_pets SET nourishment_value = 100, nourishment_updated_at = now(),
    happiness_value = 100, happiness_updated_at = now() WHERE id = _pet_id;
  RETURN jsonb_build_object('spent', cost, 'gems', bal - cost);
END $$;
REVOKE ALL ON FUNCTION public.buy_pet_treat_pack(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.buy_pet_treat_pack(uuid) TO authenticated;