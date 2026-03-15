
CREATE TABLE public.home_pets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  collectible_id uuid REFERENCES public.collectibles(id),
  name text,
  species text NOT NULL,
  emoji text NOT NULL,
  rarity text NOT NULL DEFAULT 'common',
  naming_complete boolean DEFAULT false,
  nourishment_value numeric DEFAULT 100,
  nourishment_updated_at timestamptz DEFAULT now(),
  happiness_value numeric DEFAULT 100,
  happiness_updated_at timestamptz DEFAULT now(),
  cleanliness_value numeric DEFAULT 100,
  cleanliness_updated_at timestamptz DEFAULT now(),
  rest_value numeric DEFAULT 100,
  rest_updated_at timestamptz DEFAULT now(),
  feed_today int DEFAULT 0,
  play_today int DEFAULT 0,
  bathe_today int DEFAULT 0,
  rest_today int DEFAULT 0,
  feed_lifetime int DEFAULT 0,
  play_lifetime int DEFAULT 0,
  bathe_lifetime int DEFAULT 0,
  rest_lifetime int DEFAULT 0,
  interaction_day_reset date DEFAULT CURRENT_DATE,
  current_streak int DEFAULT 0,
  best_streak int DEFAULT 0,
  last_visit timestamptz DEFAULT now(),
  room_items text[] DEFAULT '{}',
  rare_mood_log timestamptz[] DEFAULT '{}',
  next_rare_mood timestamptz,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE public.home_pets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own pet"
  ON public.home_pets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own pet"
  ON public.home_pets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own pet"
  ON public.home_pets FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
