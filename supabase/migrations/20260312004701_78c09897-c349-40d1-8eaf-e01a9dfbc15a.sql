
-- Push The Rock shared game state
CREATE TABLE public.game_state (
  id integer PRIMARY KEY DEFAULT 1,
  rock_col integer NOT NULL DEFAULT 4,
  rock_row integer NOT NULL DEFAULT 4,
  total_pushes integer NOT NULL DEFAULT 0,
  last_push_time timestamptz NOT NULL DEFAULT now(),
  bomb_start_time timestamptz,
  idle_limit integer NOT NULL DEFAULT 3600,
  destroyed_cells text[] NOT NULL DEFAULT '{}',
  polluted_cells text[] NOT NULL DEFAULT '{}',
  game_over boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.game_state ENABLE ROW LEVEL SECURITY;

-- Everyone can read the shared game state
CREATE POLICY "Anyone can view game state" ON public.game_state FOR SELECT TO public USING (true);

-- Authenticated users can update the shared state
CREATE POLICY "Authenticated users can update game state" ON public.game_state FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- Insert initial row
INSERT INTO public.game_state (id) VALUES (1);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_state;

-- Push log for tracking individual pushes
CREATE TABLE public.push_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid DEFAULT auth.uid(),
  direction text NOT NULL,
  from_col integer NOT NULL,
  from_row integer NOT NULL,
  to_col integer NOT NULL,
  to_row integer NOT NULL,
  pushed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.push_log ENABLE ROW LEVEL SECURITY;

-- Anyone can insert pushes
CREATE POLICY "Authenticated users can insert pushes" ON public.push_log FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Anyone can read push log
CREATE POLICY "Anyone can view push log" ON public.push_log FOR SELECT TO public USING (true);
