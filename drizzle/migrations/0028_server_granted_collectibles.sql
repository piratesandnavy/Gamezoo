CREATE TABLE public.collectible_catalog (
  species text PRIMARY KEY,
  name text,
  emoji text NOT NULL,
  rarity text,
  zoo_emoji text,
  zoo_rarity text,
  zoo_tier text
);
GRANT ALL ON public.collectible_catalog TO service_role;
ALTER TABLE public.collectible_catalog ENABLE ROW LEVEL SECURITY;

INSERT INTO public.collectible_catalog(species, name, emoji, rarity, zoo_emoji, zoo_rarity, zoo_tier) VALUES
('cat','Cat','🐱','common','🐱','common','free'),
('dog','Dog','🐶','common','🐕','common','free'),
('hamster','Hamster','🐹','common','🐹','common','free'),
('rabbit','Rabbit','🐰','common','🐰','common','free'),
('frog','Frog','🐸','common','🐸','common','free'),
('turtle','Turtle','🐢','common',NULL,NULL,NULL),
('fish','Fish','🐟','common',NULL,NULL,NULL),
('bird','Bird','🐦','common',NULL,NULL,NULL),
('mouse','Mouse','🐭','common',NULL,NULL,NULL),
('parrot','Parrot','🦜','common',NULL,NULL,NULL),
('fox','Fox','🦊','uncommon','🦊','uncommon','free'),
('wolf','Wolf','🐺','uncommon',NULL,NULL,NULL),
('raccoon','Raccoon','🦝','uncommon',NULL,NULL,NULL),
('penguin','Penguin','🐧','uncommon','🐧','uncommon','free'),
('duck','Duck','🦆','uncommon',NULL,NULL,NULL),
('owl','Owl','🦉','uncommon',NULL,NULL,NULL),
('butterfly','Butterfly','🦋','uncommon',NULL,NULL,NULL),
('chipmunk','Chipmunk','🐿️','uncommon',NULL,NULL,NULL),
('lizard','Lizard','🦎','uncommon',NULL,NULL,NULL),
('white-rabbit','White Rabbit','🐇','uncommon',NULL,NULL,NULL),
('hedgehog','Hedgehog','🦔','uncommon',NULL,NULL,NULL),
('caterpillar','Caterpillar','🐛','uncommon',NULL,NULL,NULL),
('snail','Snail','🐌','uncommon',NULL,NULL,NULL),
('otter','Otter','🦦','uncommon',NULL,NULL,NULL),
('lion','Lion','🦁','rare','🦁','rare','pro'),
('tiger','Tiger','🐯','rare','🐯','epic','pro'),
('flamingo','Flamingo','🦩','rare',NULL,NULL,NULL),
('peacock','Peacock','🦚','rare',NULL,NULL,NULL),
('crocodile','Crocodile','🐊','rare',NULL,NULL,NULL),
('panda','Panda','🐼','rare','🐼','rare','pro'),
('giraffe','Giraffe','🦒','rare',NULL,NULL,NULL),
('shark','Shark','🦈','rare',NULL,NULL,NULL),
('elephant','Elephant','🐘','rare',NULL,NULL,NULL),
('kangaroo','Kangaroo','🦘','rare',NULL,NULL,NULL),
('unicorn','Unicorn','🦄','epic','🦄','legendary','ultra'),
('phoenix','Phoenix','🔥','epic',NULL,NULL,NULL),
('dragon','Dragon','🐉','legendary','🐉','legendary','ultra'),
('trex','T-Rex','🦖','legendary',NULL,NULL,NULL),
('dodo','Dodo','🦤','legendary',NULL,NULL,NULL),
('cosmic-whale','Cosmic Whale','🐋','legendary',NULL,NULL,NULL);

CREATE OR REPLACE FUNCTION public.grant_collectible(_source text, _species text DEFAULT NULL, _name text DEFAULT NULL, _pet_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  _uid uuid := auth.uid();
  _tier text;
  _cat public.collectible_catalog%ROWTYPE;
  _nm text := NULLIF(left(btrim(COALESCE(_name, '')), 24), '');
  _roll numeric;
  _rar text;
  _cap int;
  _cnt int;
  _id uuid;
  _gid text;
  _icon text;
  _pet_name text;
  _day timestamptz := date_trunc('day', now());
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  -- One grant at a time per player so daily limits can't be raced.
  PERFORM pg_advisory_xact_lock(hashtextextended('grant_collectible:' || _uid::text, 0));
  SELECT COALESCE(subscription_tier, 'free') INTO _tier FROM profiles WHERE user_id = _uid;
  _tier := COALESCE(_tier, 'free');

  IF _source = 'welcome' THEN
    IF EXISTS (SELECT 1 FROM welcome_gift_log WHERE user_id = _uid) THEN
      RETURN jsonb_build_object('ok', false, 'error', 'already_granted');
    END IF;
    SELECT id INTO _id FROM collectibles WHERE user_id = _uid ORDER BY earned_at LIMIT 1;
    IF _id IS NOT NULL THEN
      INSERT INTO welcome_gift_log(user_id, collectible_id) VALUES (_uid, _id) ON CONFLICT DO NOTHING;
      RETURN jsonb_build_object('ok', false, 'error', 'already_granted');
    END IF;
    -- A guest starter pet is only ever common/uncommon; anything else is re-rolled here.
    SELECT * INTO _cat FROM collectible_catalog WHERE species = _species AND rarity IN ('common', 'uncommon');
    IF NOT FOUND THEN
      _nm := NULL;
      _roll := random() * 100;
      _rar := CASE WHEN _roll < 2 THEN 'legendary' WHEN _roll < 8 THEN 'epic' WHEN _roll < 20 THEN 'rare' WHEN _roll < 45 THEN 'uncommon' ELSE 'common' END;
      SELECT * INTO _cat FROM collectible_catalog WHERE rarity = _rar ORDER BY random() LIMIT 1;
    END IF;
    INSERT INTO collectibles(user_id, name, icon, rarity, game_id)
    VALUES (_uid, COALESCE(_nm, _cat.name), _cat.emoji, _cat.rarity, 'welcome-gift-' || _cat.species) RETURNING id INTO _id;
    INSERT INTO welcome_gift_log(user_id, collectible_id) VALUES (_uid, _id);
    RETURN jsonb_build_object('ok', true, 'id', _id, 'species', _cat.species, 'rarity', _cat.rarity);

  ELSIF _source = 'guest-hatch' THEN
    SELECT * INTO _cat FROM collectible_catalog WHERE species = _species AND rarity IN ('common', 'uncommon');
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'invalid_species'); END IF;
    IF EXISTS (SELECT 1 FROM collectibles WHERE user_id = _uid AND game_id LIKE 'guest-hatch-%' AND earned_at > now() - interval '24 hours') THEN
      RETURN jsonb_build_object('ok', false, 'error', 'daily_limit');
    END IF;
    INSERT INTO collectibles(user_id, name, icon, rarity, game_id)
    VALUES (_uid, COALESCE(_nm, _cat.name), _cat.emoji, _cat.rarity, 'guest-hatch-' || _cat.species) RETURNING id INTO _id;
    RETURN jsonb_build_object('ok', true, 'id', _id, 'species', _cat.species, 'rarity', _cat.rarity);

  ELSIF _source = 'zoo-take-home' THEN
    SELECT * INTO _cat FROM collectible_catalog WHERE species = _species AND zoo_rarity IS NOT NULL;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'invalid_species'); END IF;
    IF _cat.zoo_tier = 'ultra' AND _tier <> 'ultra' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'tier_required');
    END IF;
    _cap := CASE WHEN _tier = 'ultra' THEN NULL WHEN _tier = 'pro' THEN 3 ELSE 1 END;
    SELECT count(*) INTO _cnt FROM collectibles
      WHERE user_id = _uid AND game_id LIKE 'zoo-keeper-reborn-%' AND game_id NOT LIKE 'zoo-keeper-reborn-star-%' AND earned_at >= _day;
    IF _cap IS NOT NULL AND _cnt >= _cap THEN RETURN jsonb_build_object('ok', false, 'error', 'daily_limit'); END IF;
    INSERT INTO collectibles(user_id, name, icon, rarity, game_id)
    VALUES (_uid, _cat.species, _cat.zoo_emoji, _cat.zoo_rarity, 'zoo-keeper-reborn-' || _cat.species) RETURNING id INTO _id;
    RETURN jsonb_build_object('ok', true, 'id', _id, 'species', _cat.species, 'rarity', _cat.zoo_rarity);

  ELSIF _source = 'zoo-star' THEN
    SELECT count(*) INTO _cnt FROM collectibles
      WHERE user_id = _uid AND game_id LIKE 'zoo-keeper-reborn-star-%' AND earned_at >= _day;
    IF _cnt >= 5 THEN RETURN jsonb_build_object('ok', false, 'error', 'daily_limit'); END IF;
    SELECT * INTO _cat FROM collectible_catalog WHERE species = 'penguin';
    INSERT INTO collectibles(user_id, name, icon, rarity, game_id)
    VALUES (_uid, _cat.species, _cat.zoo_emoji, 'uncommon', 'zoo-keeper-reborn-star-' || _cat.species) RETURNING id INTO _id;
    RETURN jsonb_build_object('ok', true, 'id', _id, 'species', _cat.species, 'rarity', 'uncommon');

  ELSIF _source = 'spa-portrait' THEN
    SELECT COALESCE(NULLIF(btrim(name), ''), 'Pet') INTO _pet_name FROM home_pets WHERE id = _pet_id AND user_id = _uid;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'invalid_pet'); END IF;
    SELECT count(*) INTO _cnt FROM collectibles
      WHERE user_id = _uid AND game_id LIKE 'spa-portrait-%' AND earned_at >= _day;
    IF _cnt >= 3 THEN RETURN jsonb_build_object('ok', false, 'error', 'daily_limit'); END IF;
    _gid := 'spa-portrait-' || _pet_id::text || '-' || (extract(epoch FROM clock_timestamp()) * 1000)::bigint::text;
    _icon := '🖼️';
    INSERT INTO collectibles(user_id, name, icon, rarity, game_id)
    VALUES (_uid, _pet_name || '''s Spa Portrait · ' || to_char(now(), 'YYYY-MM-DD'), _icon, 'rare', _gid) RETURNING id INTO _id;
    RETURN jsonb_build_object('ok', true, 'id', _id, 'rarity', 'rare');
  END IF;

  RAISE EXCEPTION 'unknown_source';
END $fn$;

REVOKE EXECUTE ON FUNCTION public.grant_collectible(text, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_collectible(text, text, text, uuid) TO authenticated, service_role;

-- Players can no longer write cards or the welcome record directly.
DROP POLICY IF EXISTS "Users can insert their own collectibles" ON public.collectibles;
REVOKE INSERT ON public.collectibles FROM authenticated, anon;
DROP POLICY IF EXISTS "Users can insert own welcome log" ON public.welcome_gift_log;
REVOKE INSERT ON public.welcome_gift_log FROM authenticated, anon;

CREATE OR REPLACE FUNCTION public.guard_collectible_writes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'Cards can only be granted by the game server';
  END IF;
  IF (to_jsonb(NEW) - 'name') IS DISTINCT FROM (to_jsonb(OLD) - 'name') THEN
    RAISE EXCEPTION 'Only the card name can be changed';
  END IF;
  RETURN NEW;
END $fn$;

-- A pet's rarity always comes from the card it was hatched from.
CREATE OR REPLACE FUNCTION public.guard_home_pet_rarity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
DECLARE _rar text;
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.collectible_id IS NULL THEN
      NEW.rarity := 'common';
    ELSE
      SELECT rarity INTO _rar FROM public.collectibles WHERE id = NEW.collectible_id AND user_id = NEW.user_id;
      IF NOT FOUND THEN RAISE EXCEPTION 'This card does not belong to you'; END IF;
      NEW.rarity := _rar;
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.rarity IS DISTINCT FROM OLD.rarity OR NEW.collectible_id IS DISTINCT FROM OLD.collectible_id THEN
    RAISE EXCEPTION 'A pet''s rarity and card cannot be changed';
  END IF;
  RETURN NEW;
END $fn$;

CREATE TRIGGER trg_guard_home_pet_rarity
BEFORE INSERT OR UPDATE ON public.home_pets
FOR EACH ROW EXECUTE FUNCTION public.guard_home_pet_rarity();