import type { MoodKey, RareMoodKey } from './mood-config';
import { STICKER_BG, STICKER_ACCENT, MOOD_VISUALS, RARE_MOOD_VISUALS } from './mood-config';

export interface StickerDef {
  id: string;
  category: 'activity' | 'mood' | 'rare_mood' | 'state' | 'stage';
  caption: (name: string) => string;
  emoji: string;
  bgColor: string;
  accentColor: string;
}

// Activity stickers — species-aware food/toy are injected at render time
export const ACTIVITY_STICKERS: Record<string, StickerDef> = {
  feed: {
    id: 'feed',
    category: 'activity',
    caption: (n) => `${n} says Nom nom! 🍖`,
    emoji: '🍖',
    bgColor: '#2e1a0a',
    accentColor: '#ffa028',
  },
  play: {
    id: 'play',
    category: 'activity',
    caption: (n) => `${n} is Living their best life! 🎾`,
    emoji: '🎾',
    bgColor: '#0a2e1a',
    accentColor: '#22c55e',
  },
  bathe: {
    id: 'bathe',
    category: 'activity',
    caption: (n) => `${n} is Squeaky clean! 🛁`,
    emoji: '🛁',
    bgColor: '#0a1e2e',
    accentColor: '#38bdf8',
  },
  rest: {
    id: 'rest',
    category: 'activity',
    caption: (n) => `${n} — Do not disturb 💤`,
    emoji: '💤',
    bgColor: '#1a0a2e',
    accentColor: '#a78bfa',
  },
};

// Mood stickers derived from mood-config
export function getMoodSticker(mood: MoodKey): StickerDef {
  return {
    id: `mood-${mood}`,
    category: 'mood',
    caption: MOOD_VISUALS[mood].stickerCaption,
    emoji: MOOD_VISUALS[mood].particleChar,
    bgColor: STICKER_BG[mood],
    accentColor: STICKER_ACCENT[mood],
  };
}

// Rare mood stickers
export function getRareMoodSticker(rare: RareMoodKey): StickerDef {
  const v = RARE_MOOD_VISUALS[rare];
  return {
    id: `rare-${rare}`,
    category: 'rare_mood',
    caption: v.stickerCaption,
    emoji: v.emoji,
    bgColor: '#0a0a1e',
    accentColor: '#ffd700',
  };
}

// State stickers (low care stats)
export const STATE_STICKERS: Record<string, StickerDef> = {
  hungry: {
    id: 'state-hungry',
    category: 'state',
    caption: (n) => `${n} is Starving! 😩`,
    emoji: '😩',
    bgColor: '#2e1a0a',
    accentColor: '#f97316',
  },
  bored: {
    id: 'state-bored',
    category: 'state',
    caption: (n) => `${n} is Bored... 😐`,
    emoji: '😐',
    bgColor: '#2e2e0a',
    accentColor: '#eab308',
  },
  dirty: {
    id: 'state-dirty',
    category: 'state',
    caption: (n) => `${n} Needs a bath 🫧`,
    emoji: '🫧',
    bgColor: '#0a1e2e',
    accentColor: '#06b6d4',
  },
  tired: {
    id: 'state-tired',
    category: 'state',
    caption: (n) => `${n} is Exhausted 😴`,
    emoji: '😴',
    bgColor: '#1a0a2e',
    accentColor: '#8b5cf6',
  },
};

// Stage stickers
export const STAGE_STICKERS: Record<string, StickerDef> = {
  awake: {
    id: 'stage-awake',
    category: 'stage',
    caption: (n) => `${n} has Awakened! 🌟`,
    emoji: '🌟',
    bgColor: '#1a1a0a',
    accentColor: '#fbbf24',
  },
  playful: {
    id: 'stage-playful',
    category: 'stage',
    caption: (n) => `${n} is Playful! 🎈`,
    emoji: '🎈',
    bgColor: '#2e0a1e',
    accentColor: '#ec4899',
  },
  bonded: {
    id: 'stage-bonded',
    category: 'stage',
    caption: (n) => `${n} — Bonded forever 💖`,
    emoji: '💖',
    bgColor: '#0a2e2e',
    accentColor: '#14b8a6',
  },
};

/** Get the current "active" sticker based on pet state */
export function getCurrentSticker(
  mood: MoodKey | null,
  rareMood: string | null,
  stage: string,
  stats: { nourishment: number; happiness: number; cleanliness: number; rest: number },
): StickerDef {
  // Rare mood takes priority
  if (rareMood && RARE_MOOD_VISUALS[rareMood as RareMoodKey]) {
    return getRareMoodSticker(rareMood as RareMoodKey);
  }

  // Low stat states
  if (stats.nourishment < 25) return STATE_STICKERS.hungry;
  if (stats.happiness < 25) return STATE_STICKERS.bored;
  if (stats.cleanliness < 25) return STATE_STICKERS.dirty;
  if (stats.rest < 25) return STATE_STICKERS.tired;

  // Stage stickers for milestones
  if (stage === 'bonded') return STAGE_STICKERS.bonded;

  // Default to mood
  return getMoodSticker(mood || 'chaotic');
}

/** Get all sticker definitions for gallery */
export function getAllStickerDefs(): StickerDef[] {
  const moods: MoodKey[] = ['dark', 'sharp', 'fast', 'soft', 'fierce', 'chaotic'];
  const rares: RareMoodKey[] = ['dreamy', 'playful_frenzy', 'zen', 'mischievous'];
  return [
    ...Object.values(ACTIVITY_STICKERS),
    ...moods.map(getMoodSticker),
    ...rares.map(getRareMoodSticker),
    ...Object.values(STATE_STICKERS),
    ...Object.values(STAGE_STICKERS),
  ];
}
