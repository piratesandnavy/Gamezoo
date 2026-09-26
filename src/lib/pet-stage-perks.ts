/** Permanent perks unlocked as the pet matures. Mirrored server-side in
 *  collect_pet_exhibit (exhibit rate) and resolve_challenge (duel bonus). */
export interface StagePerk {
  exhibitRate: number; // gems / hour
  decayFactor: number; // 1 = normal decay
  duelBonus: number; // extra fraction of winnings
}

export const STAGE_PERKS: Record<string, StagePerk> = {
  dormant: { exhibitRate: 1, decayFactor: 1, duelBonus: 0 },
  awake: { exhibitRate: 1, decayFactor: 1, duelBonus: 0 },
  playful: { exhibitRate: 1.5, decayFactor: 0.85, duelBonus: 0.1 },
  bonded: { exhibitRate: 2, decayFactor: 0.7, duelBonus: 0.2 },
};

export const getStagePerk = (stage?: string | null): StagePerk =>
  STAGE_PERKS[stage ?? 'awake'] ?? STAGE_PERKS.awake;

export const stageDecayFactor = (stage?: string | null) => getStagePerk(stage).decayFactor;

export function stagePerkLabels(stage?: string | null): string[] {
  const p = getStagePerk(stage);
  const out = [`${p.exhibitRate} 💎/hr exhibit`];
  if (p.decayFactor < 1) out.push(`-${Math.round((1 - p.decayFactor) * 100)}% stat decay`);
  if (p.duelBonus > 0) out.push(`+${Math.round(p.duelBonus * 100)}% duel wins`);
  return out;
}
