
-- Allow anyone authenticated to view open challenges (so opponents can see the challenge page before accepting)
CREATE POLICY "Anyone can view open challenges" ON public.challenges
  FOR SELECT TO authenticated
  USING (status = 'open');
