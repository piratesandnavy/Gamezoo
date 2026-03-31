
-- Add animal welfare columns to home_pets
ALTER TABLE public.home_pets
  ADD COLUMN IF NOT EXISTS neglect_strikes integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS seized_at timestamptz,
  ADD COLUMN IF NOT EXISTS seizure_fine integer NOT NULL DEFAULT 200,
  ADD COLUMN IF NOT EXISTS community_service_remaining integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS donated_at timestamptz,
  ADD COLUMN IF NOT EXISTS seized_reason text;

-- Add pet_strikes to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS pet_strikes integer NOT NULL DEFAULT 0;

-- Create zoo_residents table
CREATE TABLE public.zoo_residents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  original_owner_id uuid NOT NULL,
  species text NOT NULL,
  emoji text NOT NULL,
  name text,
  rarity text NOT NULL DEFAULT 'common',
  reason text NOT NULL DEFAULT 'donated',
  arrived_at timestamptz NOT NULL DEFAULT now(),
  rescued_at timestamptz
);

ALTER TABLE public.zoo_residents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view zoo residents"
  ON public.zoo_residents FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Owners can insert their own residents"
  ON public.zoo_residents FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = original_owner_id);

CREATE POLICY "Owners can update their own residents"
  ON public.zoo_residents FOR UPDATE TO authenticated
  USING (auth.uid() = original_owner_id);

-- Create zoo_postcards table
CREATE TABLE public.zoo_postcards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES public.zoo_residents(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read boolean NOT NULL DEFAULT false
);

ALTER TABLE public.zoo_postcards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view own postcards"
  ON public.zoo_postcards FOR SELECT TO authenticated
  USING (auth.uid() = owner_id);

CREATE POLICY "Owners can update own postcards"
  ON public.zoo_postcards FOR UPDATE TO authenticated
  USING (auth.uid() = owner_id);

CREATE POLICY "Owners can insert own postcards"
  ON public.zoo_postcards FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = owner_id);
