import { ANIMALS_BY_RARITY, getAnimalById, type PixelAnimalSprite } from '@/lib/pixel-animals';

/** A guest's starter pet, kept on-device until they sign up (then migrated by grantWelcomeGift). */
export interface GuestPet { species: string; name: string; named: boolean; earnedAt: string }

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

/** Award the starter pet once, on a guest's first finished game. */
export function awardGuestPetIfFirstGame() {
  try { sessionStorage.removeItem('gz_onboard_first_game'); } catch { /* ignore */ }
  if (readGuestPet()) return;
  const pool = ANIMALS_BY_RARITY.common;
  const sprite = pool[Math.floor(Math.random() * pool.length)];
  writeGuestPet({ species: sprite.id, name: sprite.name, named: false, earnedAt: new Date().toISOString() });
  window.dispatchEvent(new CustomEvent(GUEST_PET_EVENT));
}
