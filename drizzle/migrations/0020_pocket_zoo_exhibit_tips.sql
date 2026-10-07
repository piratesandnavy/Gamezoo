CREATE TABLE public.exhibit_tips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id uuid NOT NULL REFERENCES public.home_pets(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  visitor_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('snack','tip')),
  amount integer NOT NULL CHECK (amount BETWEEN 1 AND 5),
  emoji text NOT NULL,
  collected boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX exhibit_tips_pet_idx ON public.exhibit_tips(pet_id, created_at DESC);
CREATE INDEX exhibit_tips_visitor_idx ON public.exhibit_tips(visitor_id, created_at DESC);
GRANT SELECT ON public.exhibit_tips TO authenticated;
GRANT ALL ON public.exhibit_tips TO service_role;
ALTER TABLE public.exhibit_tips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners and visitors read their tips" ON public.exhibit_tips FOR SELECT TO authenticated
  USING (auth.uid() = owner_id OR auth.uid() = visitor_id);

CREATE OR REPLACE FUNCTION public.get_exhibit_pets(_limit integer DEFAULT 6)
RETURNS TABLE(id uuid, owner_id uuid, owner_name text, name text, species text, emoji text, rarity text, stage text, duel_rating integer, current_streak integer, mutation_traits jsonb, exhibit_since timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.user_id, coalesce(pr.username, 'Keeper'), coalesce(p.name, p.species), p.species, p.emoji, p.rarity, p.stage,
         p.duel_rating, coalesce(p.current_streak, 0), p.mutation_traits, p.exhibit_since
  FROM home_pets p LEFT JOIN profiles pr ON pr.user_id = p.user_id
  WHERE p.exhibit_since IS NOT NULL AND p.seized_at IS NULL AND p.donated_at IS NULL
  ORDER BY random() LIMIT least(greatest(_limit, 1), 12);
$$;

CREATE OR REPLACE FUNCTION public.tip_exhibit_pet(_pet_id uuid, _kind text, _amount integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _owner uuid;
  _gems integer;
  _emoji text;
  _amt integer;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Sign in to tip'; END IF;
  SELECT user_id INTO _owner FROM home_pets WHERE id = _pet_id AND exhibit_since IS NOT NULL AND seized_at IS NULL;
  IF _owner IS NULL THEN RAISE EXCEPTION 'This pet is no longer on exhibit'; END IF;
  IF _owner = _uid THEN RAISE EXCEPTION 'You cannot tip your own pet'; END IF;
  IF EXISTS (SELECT 1 FROM exhibit_tips WHERE pet_id = _pet_id AND visitor_id = _uid AND created_at > now() - interval '24 hours') THEN
    RAISE EXCEPTION 'You already treated this pet today';
  END IF;
  IF _kind = 'snack' THEN
    IF (SELECT count(*) FROM exhibit_tips WHERE visitor_id = _uid AND kind = 'snack' AND created_at > now() - interval '24 hours') >= 3 THEN
      RAISE EXCEPTION 'No zoo snacks left today';
    END IF;
    _amt := 1; _emoji := '🥕';
  ELSIF _kind = 'tip' AND _amount IN (1,3,5) THEN
    _amt := _amount;
    _emoji := CASE _amount WHEN 1 THEN '🍎' WHEN 3 THEN '🥩' ELSE '👑' END;
  ELSE
    RAISE EXCEPTION 'Invalid tip';
  END IF;
  IF (SELECT coalesce(sum(amount),0) FROM exhibit_tips WHERE pet_id = _pet_id AND created_at > now() - interval '24 hours') + _amt > 30 THEN
    RAISE EXCEPTION 'This pet''s tip jar is full for today';
  END IF;
  IF _kind = 'tip' THEN
    SELECT gems INTO _gems FROM profiles WHERE user_id = _uid FOR UPDATE;
    IF coalesce(_gems,0) < _amt THEN RAISE EXCEPTION 'Not enough gems'; END IF;
    UPDATE profiles SET gems = gems - _amt WHERE user_id = _uid;
  END IF;
  INSERT INTO exhibit_tips(pet_id, owner_id, visitor_id, kind, amount, emoji) VALUES (_pet_id, _owner, _uid, _kind, _amt, _emoji);
  RETURN jsonb_build_object('ok', true, 'amount', _amt, 'emoji', _emoji,
    'snacks_left', 3 - (SELECT count(*) FROM exhibit_tips WHERE visitor_id = _uid AND kind = 'snack' AND created_at > now() - interval '24 hours'));
END $$;

CREATE OR REPLACE FUNCTION public.get_exhibit_tip_summary(_pet_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'pending', coalesce(sum(t.amount),0),
    'visitors', count(*),
    'last_name', (SELECT coalesce(pr.username,'A visitor') FROM exhibit_tips t2 LEFT JOIN profiles pr ON pr.user_id = t2.visitor_id
                  WHERE t2.pet_id = _pet_id AND NOT t2.collected ORDER BY t2.created_at DESC LIMIT 1),
    'last_emoji', (SELECT t3.emoji FROM exhibit_tips t3 WHERE t3.pet_id = _pet_id AND NOT t3.collected ORDER BY t3.created_at DESC LIMIT 1))
  FROM exhibit_tips t WHERE t.pet_id = _pet_id AND t.owner_id = auth.uid() AND NOT t.collected;
$$;

CREATE OR REPLACE FUNCTION public.collect_exhibit_tips(_pet_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _sum integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  WITH c AS (UPDATE exhibit_tips SET collected = true WHERE pet_id = _pet_id AND owner_id = auth.uid() AND NOT collected RETURNING amount)
  SELECT coalesce(sum(amount),0) INTO _sum FROM c;
  IF _sum > 0 THEN UPDATE profiles SET gems = gems + _sum WHERE user_id = auth.uid(); END IF;
  RETURN _sum;
END $$;

REVOKE EXECUTE ON FUNCTION public.get_exhibit_pets(integer), public.tip_exhibit_pet(uuid,text,integer), public.get_exhibit_tip_summary(uuid), public.collect_exhibit_tips(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_exhibit_pets(integer), public.tip_exhibit_pet(uuid,text,integer), public.get_exhibit_tip_summary(uuid), public.collect_exhibit_tips(uuid) TO authenticated;