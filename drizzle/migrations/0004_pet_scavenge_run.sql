ALTER TABLE public.home_pets ADD COLUMN IF NOT EXISTS last_scavenge_at timestamptz;

CREATE OR REPLACE FUNCTION public.claim_pet_scavenge(_pet_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  st text;
  last_at timestamptz;
  lo int; hi int; odds numeric;
  gems_won int;
  bonus text := NULL;
  roll numeric;
BEGIN
  SELECT stage, last_scavenge_at INTO st, last_at
  FROM public.home_pets
  WHERE id = _pet_id AND user_id = auth.uid() AND seized_at IS NULL
  FOR UPDATE;

  IF st IS NULL THEN RAISE EXCEPTION 'Pet not found'; END IF;
  IF last_at IS NOT NULL AND last_at > now() - interval '20 hours' THEN
    RAISE EXCEPTION 'Scavenge is still on cooldown';
  END IF;

  IF st = 'bonded' THEN lo := 40; hi := 60; odds := 0.35;
  ELSIF st = 'playful' THEN lo := 25; hi := 40; odds := 0.20;
  ELSE lo := 15; hi := 25; odds := 0.10;
  END IF;

  gems_won := lo + FLOOR(random() * (hi - lo + 1));
  roll := random();
  IF roll < odds THEN
    bonus := CASE
      WHEN st = 'bonded' THEN (ARRAY['explorer_cap','mystery_shard','rare_sticker'])[1 + FLOOR(random() * 3)]
      WHEN st = 'playful' THEN (ARRAY['rare_sticker','vip_spin_token'])[1 + FLOOR(random() * 2)]
      ELSE (ARRAY['treat_pack','xp_booster'])[1 + FLOOR(random() * 2)]
    END;
  END IF;

  UPDATE public.profiles SET gems = gems + gems_won, updated_at = now() WHERE user_id = auth.uid();
  UPDATE public.home_pets
  SET last_scavenge_at = now(),
      nourishment_value = 100,
      nourishment_updated_at = now()
  WHERE id = _pet_id;

  RETURN jsonb_build_object('gems', gems_won, 'bonus', bonus, 'stage', st, 'next_at', now() + interval '20 hours');
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_pet_scavenge(uuid) TO authenticated;