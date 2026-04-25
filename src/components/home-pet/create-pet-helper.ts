import { supabase } from '@/integrations/supabase/client';
import { getSpeciesConfig } from './species-config';
import { getAnimalById } from '@/lib/pixel-animals';

/**
 * Creates a home_pets row for a user — only from a real collectible.
 *
 * NEW POLICY (April 2026): no random fallback species. If the user has
 * zero collectibles, returns null and the UI shows a "hatching…" loader
 * until the welcome gift lands. This eliminates the orphan-pet bug
 * where a random penguin was created before the welcome bird arrived.
 */
export async function ensurePetExists(userId: string) {
  // Already has a pet? Done.
  const { data: existing } = await supabase
    .from('home_pets')
    .select('id, emoji, species, is_active')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();

  if (existing) return existing;

  // Look for a collectible to derive species from
  const { data: col } = await supabase
    .from('collectibles')
    .select('id, game_id, rarity, icon')
    .eq('user_id', userId)
    .order('earned_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  // No collectible yet? Don't create a fallback. Return null so
  // useHomePet can poll for the welcome gift to arrive.
  if (!col) return null;

  const parts = col.game_id.split('-');
  const animalName = parts[parts.length - 1];
  const sprite = getAnimalById(animalName);
  const species = sprite ? animalName : 'cat';
  const emoji = (sprite?.emoji || col.icon) ?? getSpeciesConfig(species).emoji;
  const rarity = col.rarity || 'common';

  const { data: newPet, error } = await supabase
    .from('home_pets')
    .insert({
      user_id: userId,
      species,
      emoji,
      rarity,
      collectible_id: col.id,
      naming_complete: false,
      is_active: true,
    })
    .select('id, emoji, species')
    .single();

  if (error) {
    console.error('Failed to create pet:', error.message);
    return null;
  }

  return newPet;
}
