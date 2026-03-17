
-- Add new columns for pet redesign
ALTER TABLE public.home_pets
  ADD COLUMN IF NOT EXISTS stage text NOT NULL DEFAULT 'dormant',
  ADD COLUMN IF NOT EXISTS dominant_mood text DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS mutation_traits jsonb DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS games_played_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS hibernation_start timestamptz DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS all_stats_interacted jsonb DEFAULT '{}';
