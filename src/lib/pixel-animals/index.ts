export type { Rarity, PixelAnimalSprite, RarityConfig } from './types';
export { RARITY_CONFIG } from './types';

import { PixelAnimalSprite, Rarity, RARITY_CONFIG } from './types';
import { commonAnimals } from './common';
import { uncommonAnimals } from './uncommon';
import { rareAnimals } from './rare';
import { epicAnimals } from './epic';
import { legendaryAnimals } from './legendary';
import { prestigeAnimals } from './prestige';
import { CYBER_SPRITES } from './cyber-sprites';
import { cyberNewAnimals } from './cyber-new';
export { prestigeAnimals, PRESTIGE_TIER } from './prestige';

const byTier = (r: Rarity) => cyberNewAnimals.filter(a => a.rarity === r);
const commonPool = [...commonAnimals, ...byTier('common')];
const uncommonPool = [...uncommonAnimals, ...byTier('uncommon')];
const rarePool = [...rareAnimals, ...byTier('rare')];
const epicPool = [...epicAnimals, ...byTier('epic')];
const legendaryPool = [...legendaryAnimals, ...byTier('legendary')];

// Cyber Edition art replaces the hand-drawn grids; old alt/mood frames no longer match, so drop them.
for (const a of [...commonPool, ...uncommonPool, ...rarePool, ...epicPool, ...legendaryPool]) {
  const art = CYBER_SPRITES[a.id];
  if (!art) continue;
  a.palette = art.palette;
  a.pixels = art.pixels;
  delete a.framesAlt;
  delete a.moodSheets;
}

export const ALL_ANIMALS: PixelAnimalSprite[] = [
  ...commonPool,
  ...uncommonPool,
  ...rarePool,
  ...epicPool,
  ...legendaryPool,
  // Prestige Breeds resolve by id but are never in ANIMALS_BY_RARITY (no random drops).
  ...prestigeAnimals,
];

export const ANIMALS_BY_RARITY: Record<Rarity, PixelAnimalSprite[]> = {
  common: commonPool,
  uncommon: uncommonPool,
  rare: rarePool,
  epic: epicPool,
  legendary: legendaryPool,
};

export function getAnimalById(id: string): PixelAnimalSprite | undefined {
  return ALL_ANIMALS.find(a => a.id === id);
}

export function rollRandomAnimal(): PixelAnimalSprite {
  const roll = Math.random() * 100;
  let rarity: Rarity;

  if (roll < RARITY_CONFIG.legendary.chance) {
    rarity = 'legendary';
  } else if (roll < RARITY_CONFIG.legendary.chance + RARITY_CONFIG.epic.chance) {
    rarity = 'epic';
  } else if (roll < RARITY_CONFIG.legendary.chance + RARITY_CONFIG.epic.chance + RARITY_CONFIG.rare.chance) {
    rarity = 'rare';
  } else if (roll < RARITY_CONFIG.legendary.chance + RARITY_CONFIG.epic.chance + RARITY_CONFIG.rare.chance + RARITY_CONFIG.uncommon.chance) {
    rarity = 'uncommon';
  } else {
    rarity = 'common';
  }

  const pool = ANIMALS_BY_RARITY[rarity];
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Longest suffix first preserves multi-word species IDs on collectible cards. */
export function animalFromCollectibleGameId(gameId: string) {
  return [...ALL_ANIMALS].sort((a, b) => b.id.length - a.id.length)
    .find(a => gameId === a.id || gameId.endsWith(`-${a.id}`));
}
