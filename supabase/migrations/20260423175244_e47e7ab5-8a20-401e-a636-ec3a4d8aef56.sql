-- 1. Adoption tracking on zoo_residents
ALTER TABLE public.zoo_residents
  ADD COLUMN IF NOT EXISTS adopted_by uuid,
  ADD COLUMN IF NOT EXISTS adopted_at timestamptz;

-- Allow adopters (via SECURITY DEFINER function) to update adoption fields:
-- We add a permissive policy so the function (which runs as definer) is fine,
-- but also allow any authenticated user to view residents (already exists).
-- Allow adopters to update only the adoption fields on residents not yet adopted:
DROP POLICY IF EXISTS "Adopters can claim residents" ON public.zoo_residents;
CREATE POLICY "Adopters can claim residents"
  ON public.zoo_residents
  FOR UPDATE
  TO authenticated
  USING (adopted_by IS NULL AND rescued_at IS NULL AND original_owner_id <> auth.uid())
  WITH CHECK (adopted_by = auth.uid());

-- 2. Rare mood persistence + recap log on home_pets
ALTER TABLE public.home_pets
  ADD COLUMN IF NOT EXISTS current_rare_mood text,
  ADD COLUMN IF NOT EXISTS current_rare_mood_until timestamptz,
  ADD COLUMN IF NOT EXISTS mood_log jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS card_conjure_last timestamptz;

-- 3. Adoption function
CREATE OR REPLACE FUNCTION public.adopt_shelter_pet(_resident_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  adopter uuid := auth.uid();
  res record;
  gem_balance integer;
  new_pet_id uuid;
  postcard_msg text;
BEGIN
  IF adopter IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO res FROM public.zoo_residents WHERE id = _resident_id FOR UPDATE;
  IF res IS NULL THEN RAISE EXCEPTION 'Resident not found'; END IF;
  IF res.adopted_by IS NOT NULL THEN RAISE EXCEPTION 'Already adopted'; END IF;
  IF res.rescued_at IS NOT NULL THEN RAISE EXCEPTION 'Already rescued by original owner'; END IF;
  IF res.original_owner_id = adopter THEN RAISE EXCEPTION 'Cannot adopt your own pet'; END IF;

  SELECT gems INTO gem_balance FROM public.profiles WHERE user_id = adopter;
  IF gem_balance IS NULL OR gem_balance < 100 THEN
    RAISE EXCEPTION 'Insufficient gems (need 100)';
  END IF;

  UPDATE public.profiles
  SET gems = gems - 100, updated_at = now()
  WHERE user_id = adopter;

  UPDATE public.zoo_residents
  SET adopted_by = adopter, adopted_at = now()
  WHERE id = _resident_id;

  INSERT INTO public.home_pets (
    user_id, species, emoji, rarity, stage, awakened_at,
    is_active, naming_complete, bond_level
  ) VALUES (
    adopter, res.species, res.emoji, res.rarity, 'awake', now(),
    false, false, 1
  ) RETURNING id INTO new_pet_id;

  postcard_msg := '💔 ' || COALESCE(res.name, res.species) ||
                  ' was adopted by another player today. They''ll be loved — promise.';
  INSERT INTO public.zoo_postcards (resident_id, owner_id, message, read)
  VALUES (_resident_id, res.original_owner_id, postcard_msg, false);

  RETURN jsonb_build_object(
    'new_pet_id', new_pet_id,
    'gems_spent', 100,
    'species', res.species,
    'emoji', res.emoji,
    'rarity', res.rarity
  );
END;
$$;

-- 4. Ultra weekly card conjure
CREATE OR REPLACE FUNCTION public.conjure_card_for_ultra(_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller uuid := auth.uid();
  tier text;
  last_at timestamptz;
  new_id uuid;
BEGIN
  IF caller IS NULL OR caller <> _user_id THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT subscription_tier INTO tier FROM public.profiles WHERE user_id = _user_id;
  IF tier <> 'ultra' THEN
    RAISE EXCEPTION 'Ultra subscription required';
  END IF;

  SELECT card_conjure_last INTO last_at FROM public.home_pets
    WHERE user_id = _user_id ORDER BY awakened_at DESC LIMIT 1;

  IF last_at IS NOT NULL AND last_at > now() - interval '7 days' THEN
    RAISE EXCEPTION 'Weekly limit: try again later';
  END IF;

  INSERT INTO public.collectibles (user_id, game_id, icon, rarity, name)
  VALUES (_user_id, 'ultra-conjure', '🎴', 'uncommon', 'Conjured Card')
  RETURNING id INTO new_id;

  UPDATE public.home_pets SET card_conjure_last = now() WHERE user_id = _user_id;

  RETURN jsonb_build_object('collectible_id', new_id, 'rarity', 'uncommon');
END;
$$;