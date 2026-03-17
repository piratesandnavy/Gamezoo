export type MoodKey = 'dark' | 'sharp' | 'fast' | 'soft' | 'fierce' | 'chaotic';
export type RareMoodKey = 'dreamy' | 'playful_frenzy' | 'zen' | 'mischievous';

export interface MoodVisuals {
  filter: string;
  auraColor: string;
  auraGlow: string;
  particleChar: string;
  particleColor: string;
  particleCount: number;
  label: string;
  stickerCaption: (name: string) => string;
}

export interface RareMoodVisuals {
  label: string;
  emoji: string;
  overlayBg: string;
  particleEmojis: string[];
  stickerCaption: (name: string) => string;
}

export const MOOD_VISUALS: Record<MoodKey, MoodVisuals> = {
  dark: {
    filter: 'hue-rotate(260deg) saturate(1.3)',
    auraColor: 'rgba(124,58,237,0.25)',
    auraGlow: '0 0 40px rgba(124,58,237,0.35), 0 0 80px rgba(124,58,237,0.15)',
    particleChar: '▲',
    particleColor: 'rgba(124,58,237,0.7)',
    particleCount: 5,
    label: 'DARK',
    stickerCaption: (n) => `${n} is Lurking 🌑`,
  },
  sharp: {
    filter: 'hue-rotate(180deg) brightness(1.1)',
    auraColor: 'rgba(0,229,255,0.2)',
    auraGlow: '0 0 40px rgba(0,229,255,0.3), 0 0 80px rgba(0,229,255,0.1)',
    particleChar: '◆',
    particleColor: 'rgba(0,229,255,0.7)',
    particleCount: 5,
    label: 'SHARP',
    stickerCaption: (n) => `${n} is Focused 🎯`,
  },
  fast: {
    filter: 'hue-rotate(30deg) saturate(1.4)',
    auraColor: 'rgba(255,160,40,0.2)',
    auraGlow: '0 0 40px rgba(255,160,40,0.3), 0 0 80px rgba(255,160,40,0.1)',
    particleChar: '—',
    particleColor: 'rgba(255,160,40,0.8)',
    particleCount: 6,
    label: 'FAST',
    stickerCaption: (n) => `${n} is Zooming ⚡`,
  },
  soft: {
    filter: 'hue-rotate(320deg) brightness(1.15)',
    auraColor: 'rgba(255,130,180,0.2)',
    auraGlow: '0 0 40px rgba(255,130,180,0.3), 0 0 80px rgba(255,130,180,0.1)',
    particleChar: '♥',
    particleColor: 'rgba(255,130,180,0.7)',
    particleCount: 4,
    label: 'SOFT',
    stickerCaption: (n) => `${n} is Thriving ✨`,
  },
  fierce: {
    filter: 'hue-rotate(0deg) saturate(1.5)',
    auraColor: 'rgba(255,60,30,0.2)',
    auraGlow: '0 0 40px rgba(255,60,30,0.35), 0 0 80px rgba(255,60,30,0.15)',
    particleChar: '●',
    particleColor: 'rgba(255,100,30,0.8)',
    particleCount: 5,
    label: 'FIERCE',
    stickerCaption: (n) => `${n} is Raging 🔥`,
  },
  chaotic: {
    filter: 'saturate(1.3)',
    auraColor: 'rgba(255,255,255,0.15)',
    auraGlow: '0 0 40px rgba(255,100,200,0.2), 0 0 80px rgba(100,200,255,0.15)',
    particleChar: '✦',
    particleColor: 'rgba(255,200,100,0.7)',
    particleCount: 6,
    label: 'CHAOTIC',
    stickerCaption: (n) => `${n} is Unhinged 🌀`,
  },
};

export const RARE_MOOD_VISUALS: Record<RareMoodKey, RareMoodVisuals> = {
  dreamy: {
    label: 'DREAMY',
    emoji: '🌸',
    overlayBg: 'radial-gradient(ellipse at 50% 40%, rgba(180,140,255,0.15), transparent 70%)',
    particleEmojis: ['☁️', '✨', '🌙', '💫'],
    stickerCaption: (n) => `Rare Mood: ${n} is Dreamy 🌸`,
  },
  playful_frenzy: {
    label: 'PLAYFUL FRENZY',
    emoji: '🎉',
    overlayBg: 'radial-gradient(ellipse at 50% 40%, rgba(255,200,60,0.15), transparent 70%)',
    particleEmojis: ['🎊', '🎈', '⭐', '🎶'],
    stickerCaption: (n) => `Frenzy Mode: ${n} 🎉`,
  },
  zen: {
    label: 'ZEN',
    emoji: '🧘',
    overlayBg: 'radial-gradient(ellipse at 50% 40%, rgba(100,220,180,0.12), transparent 70%)',
    particleEmojis: ['🍃', '🌿', '💧', '🕊️'],
    stickerCaption: (n) => `${n} Found Peace 🧘`,
  },
  mischievous: {
    label: 'MISCHIEVOUS',
    emoji: '😈',
    overlayBg: 'radial-gradient(ellipse at 50% 40%, rgba(255,100,60,0.12), transparent 70%)',
    particleEmojis: ['💥', '😏', '🔥', '⚡'],
    stickerCaption: (n) => `${n} is Up To No Good 😈`,
  },
};

export const RARE_MOODS: RareMoodKey[] = ['dreamy', 'playful_frenzy', 'zen', 'mischievous'];

export const STICKER_BG: Record<MoodKey, string> = {
  dark: '#1a0a2e',
  sharp: '#0a1e2e',
  fast: '#2e1a0a',
  soft: '#2e0a1e',
  fierce: '#2e0a0a',
  chaotic: '#1a1a2e',
};

export const STICKER_ACCENT: Record<MoodKey, string> = {
  dark: '#7c3aed',
  sharp: '#00e5ff',
  fast: '#ffa028',
  soft: '#ff82b4',
  fierce: '#ff3c1e',
  chaotic: '#ffc864',
};
