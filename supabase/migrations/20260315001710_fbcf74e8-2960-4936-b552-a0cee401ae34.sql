CREATE POLICY "Users can update own collectible names"
ON public.collectibles FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);