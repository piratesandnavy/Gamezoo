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
