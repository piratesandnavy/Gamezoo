-- Backfill home_pets.species/emoji for pets whose linked collectible's
-- game_id suffix is a real sprite-registry species but was incorrectly
-- normalized to a different common species at creation time.
WITH valid_species(name) AS (
  VALUES ('bird'),('butterfly'),('cat'),('caterpillar'),('chipmunk'),('cosmic-whale'),
         ('crocodile'),('dodo'),('dog'),('dragon'),('duck'),('elephant'),('fish'),
         ('flamingo'),('fox'),('frog'),('giraffe'),('hamster'),('hedgehog'),('kangaroo'),
         ('lion'),('lizard'),('mouse'),('otter'),('owl'),('panda'),('parrot'),('peacock'),
         ('penguin'),('phoenix'),('rabbit'),('raccoon'),('shark'),('snail'),('tiger'),
         ('trex'),('turtle'),('unicorn'),('white-rabbit'),('wolf')
),
candidates AS (
  SELECT
    hp.id AS pet_id,
    hp.species AS old_species,
    -- Last segment of game_id, e.g. 'welcome-gift-mouse' -> 'mouse'
    regexp_replace(c.game_id, '^.*-', '') AS derived_species,
    c.icon AS collectible_icon
  FROM public.home_pets hp
  JOIN public.collectibles c ON c.id = hp.collectible_id
)
UPDATE public.home_pets hp
SET
  species = cand.derived_species,
  emoji = COALESCE(NULLIF(cand.collectible_icon, ''), hp.emoji)
FROM candidates cand
WHERE hp.id = cand.pet_id
  AND cand.derived_species IN (SELECT name FROM valid_species)
  AND cand.derived_species <> cand.old_species;