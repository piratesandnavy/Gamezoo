import { readMutationState } from './pet-mutation';

/** Rule 1 — "Play any game": a qualifying run (win or new personal best) adds a small DNA trickle. */
export const PLAY_DNA_GAIN = 1;
/** At most this many qualifying runs per local day earn DNA. */
export const PLAY_DNA_DAILY_RUNS = 3;
/** Play alone can grow a pet up to Dragon Eyes (40%); spines, wings and the Wyrm need duels and triage. */
export const PLAY_DNA_CEILING = 40;

export interface PlayDnaResult { gain: number; before: number; after: number; traits: Record<string, any> }

function localDay(now: Date) {
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function applyPlayDna(traits: Record<string, any> | null | undefined, qualifies: boolean, now = new Date()): PlayDnaResult {
  const t = { ...(traits ?? {}) };
  const before = readMutationState(t).ascensionProgress;
  const day = localDay(now);
  const runsToday = t.playDnaDay === day ? Number(t.playDnaRuns) || 0 : 0;
  if (!qualifies || runsToday >= PLAY_DNA_DAILY_RUNS || before >= PLAY_DNA_CEILING) {
    return { gain: 0, before, after: before, traits: t };
  }
  const after = Math.min(PLAY_DNA_CEILING, before + PLAY_DNA_GAIN);
  return {
    gain: after - before, before, after,
    traits: {
      ...t, ascensionProgress: after, isDragonAscended: after >= 100,
      playDnaDay: day, playDnaRuns: runsToday + 1,
      playDnaTotal: (Number(t.playDnaTotal) || 0) + (after - before),
    },
  };
}
