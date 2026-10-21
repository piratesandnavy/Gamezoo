import { ANIMALS_BY_RARITY, getAnimalById, type PixelAnimalSprite } from '@/lib/pixel-animals';

/** A guest's starter pet, kept on-device until they sign up (then migrated by grantWelcomeGift). */
export interface GuestPet { species: string; name: string; named: boolean; earnedAt: string; mutationTraits?: Record<string, any> }

const KEY = 'gz_guest_pet';
export const GUEST_PET_EVENT = 'gamezoo:guest-pet-awarded';

export function readGuestPet(): GuestPet | null {
  try { const raw = localStorage.getItem(KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

export function writeGuestPet(p: GuestPet) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* no storage */ }
}

export function clearGuestPet() {
  try { localStorage.removeItem(KEY); } catch { /* no storage */ }
}

export function guestPetSprite(p: GuestPet | null): PixelAnimalSprite | undefined {
  return p ? getAnimalById(p.species) : undefined;
}

/** Minimum score a guest must reach before the egg hatches, per game. */
export const GUEST_HATCH_GOALS: Record<string, { target: number; unit: string }> = {
  'flap-dash': { target: 5, unit: 'pipes' },
};

export function guestHatchGoal(gameId: string) {
  return GUEST_HATCH_GOALS[gameId] ?? null;
}

/**
 * Award the starter pet once, on a guest's first finished game that meets the
 * hatch goal. Returns true when the guest has a pet (already owned or just
 * awarded), false when the score fell short of the goal.
 */
export function awardGuestPetIfFirstGame(gameId?: string, score = 0): boolean {
  if (readGuestPet()) {
    try { sessionStorage.removeItem('gz_onboard_first_game'); } catch { /* ignore */ }
    return true;
  }
  const goal = gameId ? GUEST_HATCH_GOALS[gameId] : null;
  if (!goal || score < goal.target) return false;
  try { sessionStorage.removeItem('gz_onboard_first_game'); } catch { /* ignore */ }
  const pool = ANIMALS_BY_RARITY.common;
  const sprite = pool[Math.floor(Math.random() * pool.length)];
  writeGuestPet({ species: sprite.id, name: sprite.name, named: false, earnedAt: new Date().toISOString() });
  window.dispatchEvent(new CustomEvent(GUEST_PET_EVENT));
  return true;
}
