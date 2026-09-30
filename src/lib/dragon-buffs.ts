import { readMutationState } from './pet-mutation';

/**
 * Gameplay buffs granted by Dragon DNA traits (thresholds match DragonTraitLayer):
 * 20% Horns  → Horn Shield: survive one crash per run in runners
 * 40% Eyes   → Dragon Sight: +20% coin/pickup value in runners
 * 60% Spines → Spine Surge: +0.5× combo multiplier in combo games
 * 80% Wings  → Glide: 15% lighter gravity + 15% higher jumps
 * 100% Celestial Wyrm keeps every buff.
 */
export interface DragonBuffs {
  progress: number;
  hornShield: boolean;
  pickupMult: number;
  comboBonus: number;
  gravityMult: number;
  jumpMult: number;
  active: string[];
}

const KEY = 'gz_dragon_progress';

export function cacheDragonProgress(progress: number) {
  try { localStorage.setItem(KEY, String(Math.max(0, Math.min(100, progress)))); } catch { /* ignore */ }
}

if (typeof window !== 'undefined') {
  window.addEventListener('gamezoo:pet-mutated', (e) => {
    cacheDragonProgress(readMutationState((e as CustomEvent).detail).ascensionProgress);
  });
}

export function getDragonBuffs(): DragonBuffs {
  let p = 0;
  try { p = Number(localStorage.getItem(KEY)) || 0; } catch { /* ignore */ }
  const horns = p >= 20, eyes = p >= 40, spines = p >= 60, wings = p >= 80;
  return {
    progress: p,
    hornShield: horns,
    pickupMult: eyes ? 1.2 : 1,
    comboBonus: spines ? 0.5 : 0,
    gravityMult: wings ? 0.85 : 1,
    jumpMult: wings ? 1.15 : 1,
    active: [horns && 'Horn Shield', eyes && 'Dragon Sight', spines && 'Spine Surge', wings && 'Glide'].filter(Boolean) as string[],
  };
}
