CREATE TABLE public.avatar_quest_claims (
  user_id uuid PRIMARY KEY,
  claimed_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.avatar_quest_claims TO authenticated;
GRANT ALL ON public.avatar_quest_claims TO service_role;
ALTER TABLE public.avatar_quest_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own avatar claim" ON public.avatar_quest_claims FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.claim_avatar_quest()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); _avatar text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT avatar_url INTO _avatar FROM public.profiles WHERE user_id = _uid;
  IF _avatar IS NULL OR btrim(_avatar) = '' THEN
    RETURN jsonb_build_object('claimed', false, 'reason', 'no_avatar');
  END IF;
  INSERT INTO public.avatar_quest_claims(user_id) VALUES (_uid) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN jsonb_build_object('claimed', false, 'reason', 'already'); END IF;
  UPDATE public.profiles SET gems = gems + 25, points = points + 50, updated_at = now() WHERE user_id = _uid;
  RETURN jsonb_build_object('claimed', true, 'gems', 25, 'xp', 50);
END $$;
REVOKE ALL ON FUNCTION public.claim_avatar_quest() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_avatar_quest() TO authenticated;