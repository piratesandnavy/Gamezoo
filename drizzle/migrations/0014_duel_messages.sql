CREATE TABLE public.duel_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL DEFAULT auth.uid(),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 280),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX duel_messages_challenge_idx ON public.duel_messages(challenge_id, created_at);
GRANT SELECT, INSERT ON public.duel_messages TO authenticated;
GRANT ALL ON public.duel_messages TO service_role;
ALTER TABLE public.duel_messages ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_duel_participant(_challenge_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.challenges c WHERE c.id = _challenge_id
    AND (c.challenger_id = _user_id OR c.opponent_id = _user_id))
$$;

CREATE POLICY "Participants read duel chat" ON public.duel_messages FOR SELECT TO authenticated
  USING (public.is_duel_participant(challenge_id, auth.uid()));
CREATE POLICY "Participants send duel chat" ON public.duel_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = auth.uid() AND public.is_duel_participant(challenge_id, auth.uid()));

ALTER PUBLICATION supabase_realtime ADD TABLE public.duel_messages;