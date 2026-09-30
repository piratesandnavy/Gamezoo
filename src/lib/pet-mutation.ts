export interface PetMutationState {
  ascensionProgress: number; // 0–100
  isDragonAscended: boolean;
  ascendedFormId: 'celestial_wyrm' | null;
}

/** Reads the dragon state stored in home_pets.mutation_traits. */
export function readMutationState(traits: Record<string, any> | null | undefined): PetMutationState {
  const t = traits ?? {};
  const progress = Math.max(0, Math.min(100, Number(t.ascensionProgress) || 0));
  const ascended = t.isDragonAscended === true || progress >= 100;
  return { ascensionProgress: progress, isDragonAscended: ascended, ascendedFormId: ascended ? 'celestial_wyrm' : null };
}

/** Preview override: add ?wyrm=1 to the URL to see the dragon form. */
export function wyrmPreviewForced(): boolean {
  try { return new URLSearchParams(window.location.search).get('wyrm') === '1'; } catch { return false; }
}

export interface MutationRoll { before: number; after: number; gain: number; anomaly: boolean; ascended: boolean; traits: Record<string, any> }

/** Every duel win adds 15–30% Dragon DNA; 10% chance of an anomalous +45% leap. */
export function rollDuelMutation(traits: Record<string, any>, rand = Math.random, reason: 'duel_victory' | 'triage' = 'duel_victory'): MutationRoll {
  const before = readMutationState(traits).ascensionProgress;
  const anomaly = rand() < 0.1;
  const gain = anomaly ? 45 : 15 + Math.floor(rand() * 16);
  const after = Math.min(100, before + gain);
  const ascended = after >= 100;
  return {
    before, after, gain: after - before, anomaly, ascended,
    traits: {
      ...traits, ascensionProgress: after, isDragonAscended: ascended,
      totalMutationsRolled: (Number(traits.totalMutationsRolled) || 0) + 1,
      lastCatalystReason: reason,
      ...(reason === 'triage' ? { wounded: false, woundedAt: null, woundsHealed: (Number(traits.woundsHealed) || 0) + 1 } : {}),
    },
  };
}

/** Pets that lost their last duel carry battle wounds until triaged. */
export function isPetWounded(traits: Record<string, any> | null | undefined): boolean {
  return (traits ?? {}).wounded === true;
}

/** Fired by the TRIAGE button; MutationReveal heals + rolls Dragon DNA. */
export const PET_TRIAGE_EVENT = 'gamezoo:pet-triage';
