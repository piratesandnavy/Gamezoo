ALTER TABLE public.challenges ADD COLUMN challenger_message text DEFAULT NULL;

-- Allow anon users to view open challenges (for landing page before login)
CREATE POLICY "Anon can view open challenges"
ON public.challenges
FOR SELECT
TO anon
USING (status = 'open');