import type { MoodKey, RareMoodKey } from './mood-config';
import { STICKER_BG, STICKER_ACCENT, MOOD_VISUALS, RARE_MOOD_VISUALS } from './mood-config';

export interface StickerDef {
  id: string;
  category: 'activity' | 'mood' | 'rare_mood' | 'state' | 'stage';
  caption: (name: string) => string;
  emoji: string;
  bgColor: string;
  accentColor: string;
  /** If true, renders with golden border + sparkle */
  isSpecial?: boolean;
}

/** Bond sticker unlock requirements for tooltip display */
export interface BondRequirement {
  sticker: StickerDef;
  requirement: string;
  unlocked: boolean;
}

/** Check if a sticker ID is seasonal or bond-type */
export function isSpecialSticker(id: string): boolean {
  return id.startsWith('seasonal-') || id.startsWith('bond-');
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

// ─── Seasonal Event Stickers ───────────────────────────────────────
export interface SeasonalStickerDef extends StickerDef {
  season: string;
  check: (month: number, day: number) => boolean;
}

export const SEASONAL_STICKERS: SeasonalStickerDef[] = [
  {
    id: 'seasonal-halloween',
    category: 'rare_mood',
    caption: (n) => `${n} is Spooky! 🎃`,
    emoji: '🎃',
    bgColor: '#1a0a00',
    accentColor: '#ff6600',
    isSpecial: true,
    season: 'Halloween',
    check: (m, d) => (m === 10 && d >= 15) || (m === 11 && d <= 1),
  },
  {
    id: 'seasonal-christmas',
    category: 'rare_mood',
    caption: (n) => `${n} is Festive! 🎄`,
    emoji: '🎄',
    bgColor: '#0a1a0a',
    accentColor: '#22c55e',
    isSpecial: true,
    season: 'Christmas',
    check: (m, d) => m === 12 && d >= 10,
  },
  {
    id: 'seasonal-valentine',
    category: 'rare_mood',
    caption: (n) => `${n} is Lovestruck! 💝`,
    emoji: '💝',
    bgColor: '#2e0a1a',
    accentColor: '#f43f5e',
    isSpecial: true,
    season: "Valentine's",
    check: (m, d) => m === 2 && d >= 10 && d <= 16,
  },
  {
    id: 'seasonal-stpatrick',
    category: 'rare_mood',
    caption: (n) => `${n} Found a Clover! ☘️`,
    emoji: '☘️',
    bgColor: '#0a2e0a',
    accentColor: '#4ade80',
    isSpecial: true,
    season: "St. Patrick's",
    check: (m, d) => m === 3 && d >= 14 && d <= 18,
  },
  {
    id: 'seasonal-newyear',
    category: 'rare_mood',
    caption: (n) => `${n} says Happy New Year! 🎆`,
    emoji: '🎆',
    bgColor: '#0a0a2e',
    accentColor: '#fbbf24',
    isSpecial: true,
    season: 'New Year',
    check: (m, d) => m === 1 && d <= 3,
  },
  {
    id: 'seasonal-summer',
    category: 'rare_mood',
    caption: (n) => `${n} is Chillin! 🏖️`,
    emoji: '🏖️',
    bgColor: '#2e2e0a',
    accentColor: '#f59e0b',
    isSpecial: true,
    season: 'Summer',
    check: (m) => m >= 6 && m <= 8,
  },
];

// ─── High Bond Level Stickers ──────────────────────────────────────
export const BOND_STICKERS: StickerDef[] = [
  {
    id: 'bond-soulmate',
    category: 'stage',
    caption: (n) => `${n} — Soulmate 💎`,
    emoji: '💎',
    bgColor: '#0a0a2e',
    accentColor: '#818cf8',
    isSpecial: true,
  },
  {
    id: 'bond-legendary',
    category: 'stage',
    caption: (n) => `${n} — Legendary Bond 👑`,
    emoji: '👑',
    bgColor: '#2e1a0a',
    accentColor: '#fbbf24',
    isSpecial: true,
  },
  {
    id: 'bond-eternal',
    category: 'stage',
    caption: (n) => `${n} — Eternal 🌌`,
    emoji: '🌌',
    bgColor: '#0a0a1a',
    accentColor: '#c084fc',
    isSpecial: true,
  },
  {
    id: 'bond-reunion',
    category: 'stage',
    caption: (n) => `${n} — Reunited at last! 🏠✨`,
    emoji: '🏠',
    bgColor: '#0a2e1a',
    accentColor: '#fbbf24',
    isSpecial: true,
  },
];

/** Get currently active seasonal stickers based on date */
export function getActiveSeasonalStickers(): SeasonalStickerDef[] {
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  return SEASONAL_STICKERS.filter((s) => s.check(m, d));
}

/** Get bond stickers unlocked by streak/lifetime stats */
export function getUnlockedBondStickers(bestStreak: number, totalLifetimeActions: number): StickerDef[] {
  const unlocked: StickerDef[] = [];
  if (bestStreak >= 14) unlocked.push(BOND_STICKERS[0]);
  if (bestStreak >= 30 || totalLifetimeActions >= 200) unlocked.push(BOND_STICKERS[1]);
  if (bestStreak >= 60 && totalLifetimeActions >= 500) unlocked.push(BOND_STICKERS[2]);
  return unlocked;
}

/** Get all bond stickers with unlock status and requirement text */
export function getBondRequirements(bestStreak: number, totalLifetimeActions: number): BondRequirement[] {
  return [
    {
      sticker: BOND_STICKERS[0],
      requirement: '14-day streak needed',
      unlocked: bestStreak >= 14,
    },
    {
      sticker: BOND_STICKERS[1],
      requirement: '30-day streak or 200 games played',
      unlocked: bestStreak >= 30 || totalLifetimeActions >= 200,
    },
    {
      sticker: BOND_STICKERS[2],
      requirement: '60-day streak & 500 games played',
      unlocked: bestStreak >= 60 && totalLifetimeActions >= 500,
    },
  ];
}

/** Get the current "active" sticker based on pet state */
export function getCurrentSticker(
  mood: MoodKey | null,
  rareMood: string | null,
  stage: string,
  stats: { nourishment: number; happiness: number; cleanliness: number; rest: number },
): StickerDef {
  // Active seasonal event takes top priority
  const seasonal = getActiveSeasonalStickers();
  if (seasonal.length > 0) return seasonal[0];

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

/** Get all sticker definitions for gallery, including seasonal & bond */
export function getAllStickerDefs(bestStreak = 0, totalLifetimeActions = 0): StickerDef[] {
  const moods: MoodKey[] = ['dark', 'sharp', 'fast', 'soft', 'fierce', 'chaotic'];
  const rares: RareMoodKey[] = ['dreamy', 'playful_frenzy', 'zen', 'mischievous'];
  const reunionUnlocked = typeof window !== 'undefined' && localStorage.getItem('pet-reunion-sticker') === '1';
  return [
    ...Object.values(ACTIVITY_STICKERS),
    ...moods.map(getMoodSticker),
    ...rares.map(getRareMoodSticker),
    ...Object.values(STATE_STICKERS),
    ...Object.values(STAGE_STICKERS),
    ...getActiveSeasonalStickers(),
    ...getUnlockedBondStickers(bestStreak, totalLifetimeActions),
    ...(reunionUnlocked ? [BOND_STICKERS[3]] : []),
  ];
}
