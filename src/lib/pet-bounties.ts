import { GAMES, getCategory, type Game } from '@/lib/games-data';
import { supabase } from '@/integrations/supabase/client';

/** Daily "my pet is craving this game" bounty. */
export interface PetBounty {
  date: string;
  gameId: string;
  gameTitle: string;
  mood: string | null;
  line: string;
  done: boolean;
  /** Craving forced to Pet Spa because the pet was dirty. */
  spa?: boolean;
}

const KEY = 'gz_pet_bounty_v1';
export const BOUNTY_GEMS = 15;
export const BOUNTY_XP = 50;
export const BOUNTY_EVENT = 'gamezoo:pet-bounty-complete';

const MOOD_CATEGORIES: Record<string, string[]> = {
  fast: ['Arcade', 'Action', 'Racing', 'Runner', 'Reflex'],
  sharp: ['Puzzle', 'Strategy', 'Word', 'Card & Board', 'Trivia'],
  fierce: ['Action', 'Shooter', 'Arcade'],
  soft: ['Casual', 'Creative', 'Simulation', 'Card & Board'],
  dark: ['Adventure', 'Action', 'Puzzle'],
  chaotic: ['Arcade', 'Casual', 'Action'],
};

const LINES: Record<string, (t: string) => string> = {
  fast: (t) => `I'm craving speed — take me into ${t}!`,
  sharp: (t) => `My brain needs a workout. ${t}, now!`,
  fierce: (t) => `I want a fight. Let's wreck ${t}.`,
  soft: (t) => `Something cosy today… ${t}?`,
  dark: (t) => `I sense something in ${t}. Take me there.`,
  chaotic: (t) => `No plan. Just chaos. ${t}!`,
};

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function hash(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function read(): PetBounty | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PetBounty;
    return parsed.date === todayKey() ? parsed : null;
  } catch {
    return null;
  }
}

function write(b: PetBounty) {
  try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* no-op */ }
}

/** Returns today's bounty, generating it once per day per mood. */
export const DIRTY_THRESHOLD = 25;

/** `dirty` undefined = keep whatever craving is stored (e.g. session checks). */
export function getPetBounty(mood: string | null, petName: string, dirty?: boolean): PetBounty | null {
  const existing = read();
  const spaGame = GAMES.find((g) => g.id === 'pet-spa' && g.status !== 'vaulted');
  if (dirty && spaGame) {
    if (existing?.spa && !existing.done) return existing;
    if (!existing?.spa || existing.done === false) {
      const b: PetBounty = { date: todayKey(), gameId: spaGame.id, gameTitle: spaGame.title, mood: mood ?? null,
        line: `I'm all grubby… take me to ${spaGame.title}!`, done: false, spa: true };
      write(b);
      return b;
    }
  }
  if (dirty === false && existing?.spa && !existing.done) {
    try { localStorage.removeItem(KEY); } catch { /* no-op */ }
    return getPetBounty(mood, petName);
  }
  if (existing?.spa) return existing;
  // Re-roll if the stored craving points at a game that no longer exists or was vaulted.
  const stillPlayable = existing && GAMES.some((g) => g.id === existing.gameId && g.status !== 'vaulted');
  if (existing && existing.mood === (mood ?? null) && stillPlayable) return existing;

  const cats = MOOD_CATEGORIES[mood ?? 'chaotic'] ?? MOOD_CATEGORIES.chaotic;
  const pool: Game[] = GAMES.filter((g) => g.tier === 'free' && !g.externalUrl && g.status !== 'vaulted' && cats.includes(getCategory(g)));
  const list = pool.length > 0 ? pool : GAMES.filter((g) => g.tier === 'free' && !g.externalUrl && g.status !== 'vaulted');
  if (list.length === 0) return null;

  const pick = list[hash(todayKey() + (mood ?? 'x') + petName) % list.length];
  const lineFn = LINES[mood ?? 'chaotic'] ?? LINES.chaotic;
  const bounty: PetBounty = {
    date: todayKey(),
    gameId: pick.id,
    gameTitle: pick.title,
    mood: mood ?? null,
    line: lineFn(pick.title),
    done: existing?.gameId === pick.id ? existing.done : false,
  };
  write(bounty);
  return bounty;
}

/** Called after a session save — pays out once if this game was the craving. */
export async function completePetBountyIfMatch(gameId: string, userId: string) {
  const bounty = read();
  if (!bounty || bounty.done || bounty.gameId !== gameId) return;
  write({ ...bounty, done: true });
  try {
    await (supabase as any).rpc('award_user_gems', {
      _user_id: userId,
      _amount: BOUNTY_GEMS,
      _reason: 'pet_bounty',
    });
  } catch { /* gems are a bonus — never block the session */ }
  window.dispatchEvent(new CustomEvent(BOUNTY_EVENT, { detail: { gameId, gems: BOUNTY_GEMS } }));
}
