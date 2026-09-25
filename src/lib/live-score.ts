export const LIVE_SCORE_EVENT = 'gamezoo:live-score';

/** Broadcast the in-progress score so overlays (duel ghost marker) can react. */
export function emitLiveScore(score: number) {
  window.dispatchEvent(new CustomEvent(LIVE_SCORE_EVENT, { detail: score }));
}
