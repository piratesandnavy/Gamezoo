import { GAMES } from '@/lib/games-data';
import { supabase } from '@/integrations/supabase/client';

/** Daily Scavenge Run — the pet digs up gems and sniffs out an arcade mission. */
export const SCAVENGE_COOLDOWN_MS = 20 * 60 * 60 * 1000;
export const CLUE_GEMS = 50;
export const CLUE_KEY = 'gz_pet_clue_v1';
export const CLUE_EVENT = 'gamezoo:pet-clue-complete';

export interface ArcadeClue {
  gameId: string;
  gameTitle: string;
  target: number;
  done: boolean;
}

export const BONUS_LABELS: Record<string, string> = {
  treat_pack: '🍬 Treat Pack',
  xp_booster: '⚡ XP Booster',
  rare_sticker: '🌟 Rare Sticker',
  vip_spin_token: '🎡 VIP Spin Token',
  explorer_cap: '🧢 Explorer Cap',
  mystery_shard: '🥚 Mystery Egg Shard',
};

export function readClue(): ArcadeClue | null {
  try {
    const raw = localStorage.getItem(CLUE_KEY);
    return raw ? (JSON.parse(raw) as ArcadeClue) : null;
  } catch {
    return null;
  }
}

function writeClue(c: ArcadeClue) {
  try { localStorage.setItem(CLUE_KEY, JSON.stringify(c)); } catch { /* no-op */ }
}

/** Picks a fresh arcade mission and stores it locally. */
export function rollClue(): ArcadeClue {
  const pool = GAMES.filter((g) => g.tier === 'free' && !g.externalUrl && g.status !== 'vaulted');
  const pick = pool[Math.floor(Math.random() * pool.length)] ?? GAMES[0];
  const clue: ArcadeClue = {
    gameId: pick.id,
    gameTitle: pick.title,
    target: [100, 250, 500][Math.floor(Math.random() * 3)],
    done: false,
  };
  writeClue(clue);
  return clue;
}

/** Called after a session save — pays the clue bounty when the target is met. */
export async function completeClueIfMatch(gameId: string, score: number, userId: string) {
  const clue = readClue();
  if (!clue || clue.done || clue.gameId !== gameId || score < clue.target) return;
  writeClue({ ...clue, done: true });
  try {
    await (supabase as any).rpc('award_user_gems', {
      _user_id: userId,
      _amount: CLUE_GEMS,
      _reason: 'pet_scavenge_clue',
    });
  } catch { /* bonus only — never block the session */ }
  window.dispatchEvent(new CustomEvent(CLUE_EVENT, { detail: { gameId, gems: CLUE_GEMS } }));
}

export function formatCountdown(ms: number) {
  const h = Math.floor(ms / 3.6e6);
  const m = Math.floor((ms % 3.6e6) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
