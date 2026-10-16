import { PixelAnimalSprite } from './types';

const base = { palette: [] as string[], pixels: [] as string[] };
/** Species introduced with the Cyber Edition art chart (pixels filled from CYBER_SPRITES). */
export const cyberNewAnimals: PixelAnimalSprite[] = [
  { ...base, id: 'chicken', name: 'Chicken', emoji: '🐔', rarity: 'common', description: 'A plucky cyber barnyard hen.' },
  { ...base, id: 'lamb', name: 'Lamb', emoji: '🐑', rarity: 'common', description: 'Fluffy electric-blue fleece.' },
  { ...base, id: 'thunderbird', name: 'Thunderbird', emoji: '⚡', rarity: 'epic', description: 'A storm eagle crackling with lightning.' },
  { ...base, id: 'sea-serpent', name: 'Sea Serpent', emoji: '🐍', rarity: 'legendary', description: 'An ancient glowing abyss serpent.' },
];
