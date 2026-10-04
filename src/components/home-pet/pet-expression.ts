/**
 * Derives a readable "face" expression for the Cyber-Tamagotchi Showcase
 * from the pet's live stats + dominant mood.
 */

export type ExpressionKey =
  | 'sleepy'
  | 'hungry'
  | 'grubby'
  | 'happy'
  | 'fierce'
  | 'zoom'
  | 'focused'
  | 'neutral'
  | 'giggling';

export interface ExpressionVisuals {
  key: ExpressionKey;
  /** ASCII face shown in the pixel speech chip */
  face: string;
  label: string;
  /** Overlay feature flags handled by PetEmotionRig */
  blush: boolean;
  sweat: boolean;
  sleepZ: boolean;
  speedLines: boolean;
  embers: boolean;
  hearts: boolean;
  sparkles: boolean;
  /** Wavy stink lines (grubby) — replaces sweat drops */
  stink: boolean;
  /** Eyes squeezed to lines (giggling) */
  squint: boolean;
  /** Idle animation tuning */
  bobDuration: number;
  bobDistance: number;
}

const BASE: Omit<ExpressionVisuals, 'key' | 'face' | 'label'> = {
  blush: false,
  sweat: false,
  sleepZ: false,
  speedLines: false,
  embers: false,
  hearts: false,
  sparkles: false,
  stink: false,
  squint: false,
  bobDuration: 3.2,
  bobDistance: 4,
};

export const EXPRESSIONS: Record<ExpressionKey, ExpressionVisuals> = {
  sleepy: { ...BASE, key: 'sleepy', face: '( -_- )', label: 'Resting', sleepZ: true, bobDuration: 4.5, bobDistance: 2 },
  hungry: { ...BASE, key: 'hungry', face: '( •́_•̀ )', label: 'Hungry', sweat: true, bobDuration: 4.2, bobDistance: 2 },
  grubby: { ...BASE, key: 'grubby', face: '( >_< )', label: 'Needs a wash', stink: true, bobDuration: 4, bobDistance: 2 },
  happy: { ...BASE, key: 'happy', face: '( ^‿^ )', label: 'Delighted', blush: true, hearts: true, bobDuration: 2.2, bobDistance: 6 },
  fierce: { ...BASE, key: 'fierce', face: '( ಠ益ಠ )', label: 'Battle ready', embers: true, bobDuration: 1.6, bobDistance: 5 },
  zoom: { ...BASE, key: 'zoom', face: '( ⚡o⚡ )', label: 'Zooming', speedLines: true, bobDuration: 1.2, bobDistance: 7 },
  focused: { ...BASE, key: 'focused', face: '( ◉_◉ )', label: 'Focused', sparkles: true, bobDuration: 3, bobDistance: 3 },
  giggling: { ...BASE, key: 'giggling', face: '( >ᴗ< )', label: 'Giggling', squint: true, blush: true, bobDuration: 0.4, bobDistance: 2 },
  neutral: { ...BASE, key: 'neutral', face: '( ･ᴗ･ )', label: 'Content', bobDuration: 3.2, bobDistance: 4 },
};

export interface ExpressionInput {
  nourishment: number;
  happiness: number;
  cleanliness: number;
  rest: number;
  mood: string | null;
  /** True right after a rest interaction */
  resting?: boolean;
}

export function getExpression(input: ExpressionInput): ExpressionVisuals {
  const { nourishment, happiness, cleanliness, mood, resting } = input;

  if (resting) return EXPRESSIONS.sleepy;
  if (nourishment < 30) return EXPRESSIONS.hungry;
  if (cleanliness < 25) return EXPRESSIONS.grubby;
  if (happiness < 30) return EXPRESSIONS.hungry;

  if (happiness >= 75 && nourishment >= 60) {
    if (mood === 'fierce') return EXPRESSIONS.fierce;
    if (mood === 'fast') return EXPRESSIONS.zoom;
    if (mood === 'sharp') return EXPRESSIONS.focused;
    return EXPRESSIONS.happy;
  }

  if (mood === 'fierce') return EXPRESSIONS.fierce;
  if (mood === 'fast') return EXPRESSIONS.zoom;
  if (mood === 'sharp') return EXPRESSIONS.focused;
  return EXPRESSIONS.neutral;
}
