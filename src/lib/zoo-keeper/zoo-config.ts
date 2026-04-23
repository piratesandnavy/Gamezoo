/**
 * Pocket Zoo — content config.
 * Pure data; no React. Imported by PocketZoo, ZooAnimal, ZooEvents.
 */

export type ZooSkinId = "default" | "tropical" | "snowy" | "blossom" | "cyber";
export type ZooEventId = "festival" | "rain" | "butterflies" | "shooting_star" | "birthday" | "visitor";

export interface ZooSkinDef {
  id: ZooSkinId;
  name: string;
  /** Sky / mid / ground HSL gradients (semantic-token friendly raw HSL). */
  sky: string;
  mid: string;
  ground: string;
  /** Decorative emojis sprinkled on mid layer. */
  decor: string[];
  /** Tier required: free | pro | ultra */
  tier: "free" | "pro" | "ultra";
  cost: number;
}

export const ZOO_SKINS: Record<ZooSkinId, ZooSkinDef> = {
  default: {
    id: "default",
    name: "Pocket Zoo",
    sky: "linear-gradient(180deg, hsl(220 60% 18%) 0%, hsl(280 50% 22%) 60%, hsl(320 50% 28%) 100%)",
    mid: "linear-gradient(180deg, transparent 0%, hsl(150 40% 22% / 0.6) 100%)",
    ground: "linear-gradient(180deg, hsl(150 35% 25%) 0%, hsl(150 40% 18%) 100%)",
    decor: ["🌳", "🌲", "🎪", "🌿"],
    tier: "free",
    cost: 0,
  },
  tropical: {
    id: "tropical",
    name: "Tropical Lagoon",
    sky: "linear-gradient(180deg, hsl(195 80% 55%) 0%, hsl(40 90% 70%) 100%)",
    mid: "linear-gradient(180deg, transparent 0%, hsl(180 50% 35% / 0.5) 100%)",
    ground: "linear-gradient(180deg, hsl(45 80% 60%) 0%, hsl(35 70% 45%) 100%)",
    decor: ["🌴", "🥥", "🌺", "🐚"],
    tier: "free",
    cost: 80,
  },
  snowy: {
    id: "snowy",
    name: "Snowdrift Den",
    sky: "linear-gradient(180deg, hsl(210 50% 30%) 0%, hsl(210 30% 70%) 100%)",
    mid: "linear-gradient(180deg, transparent 0%, hsl(210 20% 80% / 0.4) 100%)",
    ground: "linear-gradient(180deg, hsl(210 20% 92%) 0%, hsl(210 25% 80%) 100%)",
    decor: ["🌲", "❄️", "⛄", "🏔️"],
    tier: "free",
    cost: 150,
  },
  blossom: {
    id: "blossom",
    name: "Cherry Blossom",
    sky: "linear-gradient(180deg, hsl(340 70% 65%) 0%, hsl(20 80% 80%) 100%)",
    mid: "linear-gradient(180deg, transparent 0%, hsl(340 50% 60% / 0.4) 100%)",
    ground: "linear-gradient(180deg, hsl(340 40% 80%) 0%, hsl(340 30% 60%) 100%)",
    decor: ["🌸", "🏯", "🎋", "🌷"],
    tier: "free",
    cost: 250,
  },
  cyber: {
    id: "cyber",
    name: "Cyber Zoo",
    sky: "linear-gradient(180deg, hsl(280 80% 15%) 0%, hsl(180 90% 25%) 100%)",
    mid: "linear-gradient(180deg, transparent 0%, hsl(180 100% 40% / 0.3) 100%)",
    ground: "linear-gradient(180deg, hsl(280 40% 20%) 0%, hsl(180 60% 15%) 100%)",
    decor: ["🛸", "🌐", "💠", "⚡"],
    tier: "ultra",
    cost: 500,
  },
};

export interface ZooSpeciesDef {
  id: string;
  emoji: string;
  rarity: "common" | "uncommon" | "rare" | "epic" | "legendary";
  tier: "free" | "pro" | "ultra";
  /** Walk speed multiplier (px/s base = 25). */
  speed: number;
}

/**
 * The pool of animals that may roam the zoo. Mix of free + pro (pro = "visiting").
 */
export const ZOO_ANIMAL_POOL: ZooSpeciesDef[] = [
  { id: "rabbit",  emoji: "🐰", rarity: "common",   tier: "free", speed: 1.4 },
  { id: "cat",     emoji: "🐱", rarity: "common",   tier: "free", speed: 1.0 },
  { id: "dog",     emoji: "🐕", rarity: "common",   tier: "free", speed: 1.2 },
  { id: "frog",    emoji: "🐸", rarity: "common",   tier: "free", speed: 0.7 },
  { id: "hamster", emoji: "🐹", rarity: "common",   tier: "free", speed: 1.3 },
  { id: "penguin", emoji: "🐧", rarity: "uncommon", tier: "free", speed: 0.6 },
  { id: "fox",     emoji: "🦊", rarity: "uncommon", tier: "free", speed: 1.3 },
  { id: "panda",   emoji: "🐼", rarity: "rare",     tier: "pro",  speed: 0.5 },
  { id: "lion",    emoji: "🦁", rarity: "rare",     tier: "pro",  speed: 1.0 },
  { id: "tiger",   emoji: "🐯", rarity: "epic",     tier: "pro",  speed: 1.1 },
  { id: "unicorn", emoji: "🦄", rarity: "legendary",tier: "ultra",speed: 1.5 },
  { id: "dragon",  emoji: "🐉", rarity: "legendary",tier: "ultra",speed: 0.9 },
];

/** Need bubbles → action mapping. */
export const NEEDS = {
  feed:  { emoji: "🍖", action: "feed"  as const },
  wash:  { emoji: "🛁", action: "wash"  as const },
  play:  { emoji: "🎾", action: "play"  as const },
  sleep: { emoji: "💤", action: "sleep" as const },
};

export type NeedKey = keyof typeof NEEDS;

export interface ZooEventDef {
  id: ZooEventId;
  emoji: string;
  label: string;
  /** Higher = more frequent. */
  weight: number;
  /** Pro/Ultra only? */
  proOnly?: boolean;
}

export const ZOO_EVENTS: ZooEventDef[] = [
  { id: "festival",      emoji: "🎪", label: "Festival Day",   weight: 4 },
  { id: "rain",          emoji: "🌧️", label: "Rain Shower",    weight: 6 },
  { id: "butterflies",   emoji: "🦋", label: "Butterflies",    weight: 5 },
  { id: "shooting_star", emoji: "🌟", label: "Shooting Star",  weight: 1 },
  { id: "birthday",      emoji: "🎂", label: "Animal Birthday",weight: 2 },
  { id: "visitor",       emoji: "🚚", label: "New Visitor",    weight: 3 },
];
