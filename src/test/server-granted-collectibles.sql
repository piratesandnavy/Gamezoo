-- Dry run (always rolls back): cards are granted only by grant_collectible.
-- Run as a privileged session; expected output is in the DRYRUN message.
DO $$
DECLARE _u uuid; _r text := ''; _j jsonb; _cid uuid; _pid uuid; _rar text;
BEGIN
  SELECT p.user_id INTO _u FROM profiles p WHERE p.subscription_tier = 'free'
    AND EXISTS (SELECT 1 FROM home_pets h WHERE h.user_id = p.user_id)
    AND EXISTS (SELECT 1 FROM welcome_gift_log w WHERE w.user_id = p.user_id) LIMIT 1;
  SELECT id INTO _pid FROM home_pets WHERE user_id = _u LIMIT 1;
  DELETE FROM collectibles WHERE user_id = _u AND game_id LIKE 'zoo-keeper-reborn-%' AND earned_at > now() - interval '2 days';
  PERFORM set_config('request.jwt.claims', json_build_object('sub', _u, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  -- expected: blocked
  BEGIN INSERT INTO collectibles(user_id, name, icon, rarity, game_id) VALUES (_u, 'x', 'x', 'legendary', 'welcome-gift-dragon'); _r := _r || 'direct card ALLOWED | ';
  EXCEPTION WHEN OTHERS THEN _r := _r || 'direct card blocked | '; END;
  -- expected: already_granted, tier_required, ok epic, daily_limit
  _r := _r || grant_collectible('welcome', 'dragon')::text || ' | ';
  _r := _r || grant_collectible('zoo-take-home', 'dragon')::text || ' | ';
  _j := grant_collectible('zoo-take-home', 'tiger'); _cid := (_j->>'id')::uuid; _r := _r || (_j - 'id')::text || ' | ';
  _r := _r || grant_collectible('zoo-take-home', 'cat')::text || ' | ';
  -- expected: pet stored as epic (the card's rarity), rarity edit blocked
  INSERT INTO home_pets(user_id, species, emoji, rarity, collectible_id, is_active, naming_complete, stage)
    VALUES (_u, 'tiger', 'x', 'legendary', _cid, false, false, 'awake') RETURNING rarity INTO _rar;
  _r := _r || 'pet stored ' || _rar || ' | ';
  BEGIN UPDATE home_pets SET rarity = 'legendary' WHERE id = _pid; _r := _r || 'rarity edit ALLOWED';
  EXCEPTION WHEN OTHERS THEN _r := _r || 'rarity edit blocked'; END;
  RAISE EXCEPTION 'DRYRUN %', _r;
END $$;
