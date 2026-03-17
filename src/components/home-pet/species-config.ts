/** Species configuration for Home Pet */

export interface SpeciesConfig {
  id: string;
  emoji: string;
  personality: string;
  frameGlow: string;
  favoriteFood: string;
  foodEmoji: string;
  toyEmoji: string;
  surpriseDesc: string;
}

export const SPECIES: Record<string, SpeciesConfig> = {
  dog: {
    id: 'dog',
    emoji: '🐶',
    personality: 'Loyal. Enthusiastic. Tail always wagging.',
    frameGlow: 'rgba(194,139,87,0.35)',
    favoriteFood: 'Bone',
    foodEmoji: '🦴',
    toyEmoji: '🎾',
    surpriseDesc: 'Excited full-body wiggle',
  },
  cat: {
    id: 'cat',
    emoji: '🐱',
    personality: 'Independent. Affectionate on their own terms.',
    frameGlow: 'rgba(232,165,152,0.35)',
    favoriteFood: 'Fish',
    foodEmoji: '🐟',
    toyEmoji: '🧶',
    surpriseDesc: 'Full body stretch',
  },
  fox: {
    id: 'fox',
    emoji: '🦊',
    personality: 'Curious. Alert. Reacts to everything.',
    frameGlow: 'rgba(217,160,50,0.3)',
    favoriteFood: 'Blueberries',
    foodEmoji: '🫐',
    toyEmoji: '🪀',
    surpriseDesc: 'Ear swivel toward a sound',
  },
  penguin: {
    id: 'penguin',
    emoji: '🐧',
    personality: 'Earnest. Commits fully to every moment.',
    frameGlow: 'rgba(96,165,250,0.3)',
    favoriteFood: 'Fish',
    foodEmoji: '🐟',
    toyEmoji: '🎣',
    surpriseDesc: 'Excited wobble',
  },
  otter: {
    id: 'otter',
    emoji: '🦦',
    personality: 'Playful. Sometimes plays with non-toys.',
    frameGlow: 'rgba(143,170,139,0.35)',
    favoriteFood: 'Oyster',
    foodEmoji: '🦪',
    toyEmoji: '🪨',
    surpriseDesc: 'Rolls onto back and wiggles',
  },
  panda: {
    id: 'panda',
    emoji: '🐼',
    personality: 'Calm. Slow. Deep breather.',
    frameGlow: 'rgba(180,180,180,0.25)',
    favoriteFood: 'Bamboo',
    foodEmoji: '🎋',
    toyEmoji: '🎍',
    surpriseDesc: 'Deep contemplative sigh',
  },
  rabbit: {
    id: 'rabbit',
    emoji: '🐰',
    personality: 'Alert. Quick. Nose always twitching.',
    frameGlow: 'rgba(244,166,205,0.3)',
    favoriteFood: 'Carrot',
    foodEmoji: '🥕',
    toyEmoji: '🥕',
    surpriseDesc: 'Rapid nose twitch, then freeze',
  },
  dragon: {
    id: 'dragon',
    emoji: '🐉',
    personality: 'Ancient. Calm. Occasionally inscrutable.',
    frameGlow: 'rgba(124,58,237,0.35)',
    favoriteFood: 'Enchanted gem',
    foodEmoji: '🔮',
    toyEmoji: '🔮',
    surpriseDesc: 'Eyes glow with inner light',
  },
  deer: {
    id: 'deer',
    emoji: '🦌',
    personality: 'Gentle. Quiet. Looks directly at you sometimes.',
    frameGlow: 'rgba(212,175,86,0.3)',
    favoriteFood: 'Acorn',
    foodEmoji: '🌰',
    toyEmoji: '🍂',
    surpriseDesc: 'Looks directly at camera, unblinking',
  },
  flamingo: {
    id: 'flamingo',
    emoji: '🦩',
    personality: 'Graceful. Poised. Surprisingly clumsy.',
    frameGlow: 'rgba(255,130,171,0.3)',
    favoriteFood: 'Shrimp',
    foodEmoji: '🦐',
    toyEmoji: '🪶',
    surpriseDesc: 'Stands on one leg, wobbles',
  },
  parrot: {
    id: 'parrot',
    emoji: '🦜',
    personality: 'Loud. Colourful. Always watching.',
    frameGlow: 'rgba(34,197,94,0.3)',
    favoriteFood: 'Corn',
    foodEmoji: '🌽',
    toyEmoji: '🔔',
    surpriseDesc: 'Head bob with enthusiasm',
  },
};

export function getSpeciesConfig(speciesId: string): SpeciesConfig {
  return SPECIES[speciesId] || SPECIES.cat;
}

/** Get default species for a rarity — used when creating a new pet without a collectible */
export function defaultSpeciesForRarity(rarity: string): string {
  switch (rarity) {
    case 'legendary': return 'dragon';
    case 'epic': return 'deer';
    case 'rare': return 'otter';
    case 'uncommon': return 'fox';
    default: return 'cat';
  }
}
