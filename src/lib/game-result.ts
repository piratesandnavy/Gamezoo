export type GameOutcome = 'win' | 'loss' | 'complete' | 'finished';

/** Missing win signals are neutral: points alone cannot prove a victory. */
export function resolveGameOutcome(outcome?: GameOutcome, isWin?: boolean): GameOutcome {
  return outcome ?? (isWin === true ? 'win' : isWin === false ? 'loss' : 'finished');
}

export function comparePersonalBest(score: number, previousBest: number | null) {
  return {
    isNewBest: previousBest !== null && score > previousBest,
    isTiedBest: previousBest !== null && score === previousBest,
    gap: previousBest !== null ? Math.max(0, previousBest - score) : null,
  };
}