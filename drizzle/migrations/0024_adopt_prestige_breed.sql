CREATE OR REPLACE FUNCTION public.adopt_prestige_breed(_breed text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _tier text;
  _need text;
  _name text;
  _emoji text;
  _rarity text;
  _col uuid;
  _count int;
  _limit int;
  _placed text := 'collection';
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  SELECT CASE _breed
    WHEN 'prestige-corgi' THEN 'pro' WHEN 'prestige-beagle' THEN 'pro' WHEN 'prestige-schnauzer' THEN 'pro'
    WHEN 'prestige-shiba' THEN 'ultra' WHEN 'prestige-samoyed' THEN 'ultra' WHEN 'prestige-rottweiler' THEN 'ultra' END INTO _need;
  IF _need IS NULL THEN RAISE EXCEPTION 'unknown_breed'; END IF;
  SELECT COALESCE(subscription_tier,'free') INTO _tier FROM profiles WHERE user_id = _uid;
  IF _tier NOT IN ('pro','ultra') OR (_need = 'ultra' AND _tier <> 'ultra') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'tier_required', 'tier', _need);
  END IF;
  IF EXISTS (SELECT 1 FROM collectibles WHERE user_id = _uid AND game_id = _breed) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_adopted');
  END IF;
  _name := CASE _breed WHEN 'prestige-corgi' THEN 'Corgi' WHEN 'prestige-beagle' THEN 'Beagle' WHEN 'prestige-schnauzer' THEN 'Schnauzer'
    WHEN 'prestige-shiba' THEN 'Shiba Inu' WHEN 'prestige-samoyed' THEN 'Samoyed' ELSE 'Rottweiler' END;
  _emoji := CASE WHEN _breed = 'prestige-shiba' THEN '🦊' ELSE '🐕' END;
  _rarity := CASE WHEN _need = 'ultra' THEN 'epic' ELSE 'rare' END;
  INSERT INTO collectibles(user_id, name, icon, rarity, game_id) VALUES (_uid, _name, _emoji, _rarity, _breed) RETURNING id INTO _col;
  SELECT count(*) INTO _count FROM home_pets WHERE user_id = _uid;
  _limit := CASE WHEN _tier = 'ultra' THEN 2147483647 ELSE 5 END;
  IF _count < _limit THEN
    INSERT INTO home_pets(user_id, species, emoji, rarity, collectible_id, naming_complete, is_active, stage)
    VALUES (_uid, _breed, _emoji, _rarity, _col, false, _count = 0, 'awake');
    _placed := 'habitat';
  END IF;
  RETURN jsonb_build_object('ok', true, 'placed', _placed, 'name', _name);
END $$;
REVOKE ALL ON FUNCTION public.adopt_prestige_breed(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.adopt_prestige_breed(text) TO authenticated;