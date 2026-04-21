export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface PixelAnimalSprite {
  id: string;
  name: string;
  emoji: string;
  rarity: Rarity;
  description: string;
  palette: string[];   // index 0 = transparent, 1+ = hex colors
  pixels: string[];    // 32 strings of 32 chars, each char indexes palette
  /** Optional Tier-2 second frame (Epic+). Same shape as `pixels`. When present, PixelAnimal swaps frames every ~400ms. */
  framesAlt?: string[];
  /** Optional Tier-3 mood spritesheets (Legendary+). Each mood maps to N frames; PixelAnimal cycles them with steps(N). */
  moodSheets?: Record<string, string[][]>;
}

export interface RarityConfig {
  label: string;
  color: string;
  bgFrom: string;
  bgTo: string;
  glowColor: string;
  chance: number;
  borderColor: string;
  textColor: string;
}

export const RARITY_CONFIG: Record<Rarity, RarityConfig> = {
  common: {
    label: 'Common',
    color: '#a0845e',
    bgFrom: '#3d2e1a',
    bgTo: '#5c4526',
    glowColor: 'rgba(160, 132, 94, 0.3)',
    chance: 55,
    borderColor: '#8b7355',
    textColor: '#d4b896',
  },
  uncommon: {
    label: 'Uncommon',
    color: '#4a9eff',
    bgFrom: '#0f2a4a',
    bgTo: '#1a3d6b',
    glowColor: 'rgba(74, 158, 255, 0.3)',
    chance: 25,
    borderColor: '#4a7fc7',
    textColor: '#8ec5ff',
  },
  rare: {
    label: 'Rare',
    color: '#a855f7',
    bgFrom: '#2d1053',
    bgTo: '#4a1d7a',
    glowColor: 'rgba(168, 85, 247, 0.4)',
    chance: 12,
    borderColor: '#9333ea',
    textColor: '#d8b4fe',
  },
  epic: {
    label: 'Epic',
    color: '#f59e0b',
    bgFrom: '#422006',
    bgTo: '#6b3a0a',
    glowColor: 'rgba(245, 158, 11, 0.4)',
    chance: 6,
    borderColor: '#d97706',
    textColor: '#fcd34d',
  },
  legendary: {
    label: 'Legendary',
    color: '#00e5ff',
    bgFrom: '#050a12',
    bgTo: '#0a1628',
    glowColor: 'rgba(0, 229, 255, 0.5)',
    chance: 2,
    borderColor: '#00e5ff',
    textColor: '#b3f5ff',
  },
};
