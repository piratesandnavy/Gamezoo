import { supabase } from '@/integrations/supabase/client';
import { getSpeciesConfig, defaultSpeciesForRarity } from './species-config';

const COMMON_SPECIES_POOL = ['cat', 'dog', 'rabbit', 'penguin', 'parrot'];

function randomCommonSpecies(): string {
  return COMMON_SPECIES_POOL[Math.floor(Math.random() * COMMON_SPECIES_POOL.length)];
}

/**
 * Creates a home_pets row for a user.
 * Checks for a collectible first; if none, picks a random common species.
 * Returns the created row or null on error.
 */
export async function ensurePetExists(userId: string) {
  // Check if any pet already exists (active or not)
  const { data: existing } = await supabase
    .from('home_pets')
    .select('id, emoji, species, is_active')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();

  if (existing) return existing;

  // Try to derive species from user's collectible
  let species = randomCommonSpecies();
  let rarity = 'common';
  let collectibleId: string | null = null;

  const { data: col } = await supabase
    .from('collectibles')
    .select('id, game_id, rarity')
    .eq('user_id', userId)
    .order('earned_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (col) {
    const parts = col.game_id.split('-');
    const animalName = parts[parts.length - 1];
    const testConfig = getSpeciesConfig(animalName);
    if (testConfig.id === animalName) {
      species = animalName;
    }
    rarity = col.rarity || 'common';
    collectibleId = col.id;
  }

  const config = getSpeciesConfig(species);

  const { data: newPet, error } = await supabase
    .from('home_pets')
    .insert({
      user_id: userId,
      species,
      emoji: config.emoji,
      rarity,
      collectible_id: collectibleId,
      naming_complete: false,
      is_active: true, // first pet is always active
    })
    .select('id, emoji, species')
    .single();

  if (error) {
    console.error('Failed to create pet:', error.message);
    return null;
  }

  return newPet;
}
