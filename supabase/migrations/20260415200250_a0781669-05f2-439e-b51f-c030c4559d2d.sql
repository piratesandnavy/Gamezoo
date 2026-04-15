
-- Add notify_on_approve column to community_games
ALTER TABLE public.community_games ADD COLUMN notify_on_approve boolean NOT NULL DEFAULT false;

-- Allow creators to update their own community games (for notify flag)
CREATE POLICY "Creators can update own games"
ON public.community_games
FOR UPDATE
TO authenticated
USING (auth.uid() = creator_id)
WITH CHECK (auth.uid() = creator_id);
