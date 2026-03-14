
-- Gem store item catalog
CREATE TABLE public.gem_store_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  icon text NOT NULL DEFAULT '🎁',
  category text NOT NULL CHECK (category IN ('consumable', 'cosmetic', 'convenience', 'content_unlock')),
  sub_category text NOT NULL DEFAULT '',
  game_id text, -- NULL = universal, otherwise game-specific
  cost integer NOT NULL CHECK (cost > 0),
  rarity text NOT NULL DEFAULT 'common' CHECK (rarity IN ('common', 'rare', 'epic', 'legendary')),
  is_active boolean NOT NULL DEFAULT true,
  is_limited boolean NOT NULL DEFAULT false,
  available_until timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- User purchases (both permanent cosmetics and consumable history)
CREATE TABLE public.user_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  item_id uuid NOT NULL REFERENCES public.gem_store_items(id) ON DELETE CASCADE,
  purchased_at timestamptz NOT NULL DEFAULT now(),
  gems_spent integer NOT NULL DEFAULT 0,
  session_id text -- for consumables: which game session it was used in (NULL = permanent)
);

-- User active/equipped cosmetics
CREATE TABLE public.user_active_cosmetics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  slot text NOT NULL, -- e.g. 'snake_skin', 'death_effect', 'profile_frame', 'profile_badge'
  item_id uuid NOT NULL REFERENCES public.gem_store_items(id) ON DELETE CASCADE,
  game_id text, -- NULL = global cosmetic
  equipped_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, slot, game_id)
);

-- RLS
ALTER TABLE public.gem_store_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_active_cosmetics ENABLE ROW LEVEL SECURITY;

-- gem_store_items: everyone can read active items
CREATE POLICY "Anyone can view active store items" ON public.gem_store_items
  FOR SELECT USING (is_active = true);

-- user_purchases: users can read and insert their own
CREATE POLICY "Users can view own purchases" ON public.user_purchases
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own purchases" ON public.user_purchases
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- user_active_cosmetics: users can read, insert, update, delete their own
CREATE POLICY "Users can view own cosmetics" ON public.user_active_cosmetics
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own cosmetics" ON public.user_active_cosmetics
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own cosmetics" ON public.user_active_cosmetics
  FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own cosmetics" ON public.user_active_cosmetics
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
