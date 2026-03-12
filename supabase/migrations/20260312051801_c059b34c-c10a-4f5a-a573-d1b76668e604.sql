-- Allow anyone to read game_sessions for aggregate stats (play counts)
CREATE POLICY "Anyone can view game sessions for stats"
ON public.game_sessions
FOR SELECT
TO anon
USING (true);
