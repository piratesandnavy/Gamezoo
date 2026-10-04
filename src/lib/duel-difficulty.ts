import type { DifficultyLevel } from "@/hooks/use-difficulty";

export const DIFFICULTY_ORDER: DifficultyLevel[] = ["chill", "normal", "hard", "insane"];
/** Games whose duels lock to the challenger's difficulty. */
export const DIFFICULTY_DUEL_GAMES = new Set(["checkers"]);
/** Games with a pre-game picker that synthetic auto-start must not skip. */
export const NO_AUTOSTART_GAMES = new Set(["checkers"]);

const lastKey = (gameId: string) => `gz_last_difficulty_${gameId}`;

export function rememberDifficulty(gameId: string, level: DifficultyLevel) {
  try { localStorage.setItem(lastKey(gameId), level); } catch { /* ignore */ }
}

export function getLastDifficulty(gameId: string): DifficultyLevel | null {
  if (!DIFFICULTY_DUEL_GAMES.has(gameId)) return null;
  const v = localStorage.getItem(lastKey(gameId)) as DifficultyLevel | null;
  return v && DIFFICULTY_ORDER.includes(v) ? v : "normal";
}

export function nextDifficulty(level?: string | null): DifficultyLevel | null {
  const i = DIFFICULTY_ORDER.indexOf(level as DifficultyLevel);
  return i >= 0 && i < DIFFICULTY_ORDER.length - 1 ? DIFFICULTY_ORDER[i + 1] : null;
}
