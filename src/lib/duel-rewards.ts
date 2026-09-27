/** XP (profile points) granted to the winner of a head-to-head duel. */
export const DUEL_WIN_XP = 50;
/** Pet progression credited to the winner's active pet. */
export const DUEL_WIN_PET_PROGRESS = 2;
export const DUEL_WIN_EVENT = "gamezoo:duel-win-xp";

/**
 * Duel-victory rewards (+XP, pet progress, happiness refill) are credited
 * atomically by the resolve_challenge database function to whoever wins,
 * whether or not they submitted the final score. This only announces it
 * to the UI. Never throws.
 */
export async function awardDuelWinRewards(_userId: string): Promise<number> {
  try {
    window.dispatchEvent(new CustomEvent(DUEL_WIN_EVENT, { detail: { xp: DUEL_WIN_XP } }));
  } catch { /* ignore */ }
  return DUEL_WIN_XP;
}
