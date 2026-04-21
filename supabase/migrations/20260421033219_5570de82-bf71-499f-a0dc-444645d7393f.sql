-- Track when pet went away and how they returned
ALTER TABLE public.home_pets
  ADD COLUMN IF NOT EXISTS away_since timestamptz,
  ADD COLUMN IF NOT EXISTS returned_via text;

COMMENT ON COLUMN public.home_pets.away_since IS 'When the pet was seized or donated — used to drive missing-pet UI state across the platform.';
COMMENT ON COLUMN public.home_pets.returned_via IS 'How the pet was last brought home: ''game'' (community service) or ''fine'' (gem buyout). Telemetry only.';