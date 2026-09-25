CREATE OR REPLACE FUNCTION public.get_challenger_pet(_challenge_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'name', COALESCE(p.name, p.species),
    'species', p.species,
    'emoji', p.emoji,
    'rarity', p.rarity,
    'level', p.bond_level,
    'mood', p.dominant_mood,
    'look', COALESCE((
      SELECT jsonb_object_agg(ac.slot, gi.metadata->>'overlay')
      FROM public.user_active_cosmetics ac
      JOIN public.gem_store_items gi ON gi.id = ac.item_id
      WHERE ac.user_id = c.challenger_id
        AND ac.slot IN ('pet_head','pet_face')
        AND gi.metadata->>'overlay' IS NOT NULL
    ), '{}'::jsonb)
  )
  FROM public.challenges c
  JOIN public.home_pets p ON p.user_id = c.challenger_id
  WHERE c.id = _challenge_id AND p.is_active = true AND p.seized_at IS NULL
  ORDER BY p.awakened_at DESC
  LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.get_challenger_pet(uuid) TO anon, authenticated;