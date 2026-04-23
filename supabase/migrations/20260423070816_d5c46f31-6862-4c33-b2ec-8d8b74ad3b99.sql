-- Add multi-pet support columns
ALTER TABLE public.home_pets
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS awakened_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS bond_level integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS preferred_genre text;

-- Backfill: for each user, mark only the most recently created pet as active
WITH ranked AS (
  SELECT id,
         ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC NULLS LAST, id) AS rn
  FROM public.home_pets
)
UPDATE public.home_pets hp
SET is_active = (r.rn = 1)
FROM ranked r
WHERE hp.id = r.id;

-- Enforce one active pet per user
CREATE UNIQUE INDEX IF NOT EXISTS one_active_pet_per_user
  ON public.home_pets (user_id) WHERE is_active = true;

-- Helpful index for fetching a user's full menagerie
CREATE INDEX IF NOT EXISTS idx_home_pets_user_id ON public.home_pets (user_id);