export const CHALLENGE_COUNTDOWN_SECONDS = 3;

export interface ChallengeEntryState {
  status: string;
  wager_gems: number;
  challenger_score: number | null;
  challenger_id: string;
  opponent_id: string | null;
  opponent_score: number | null;
  expires_at: string;
}

export function canAutoEnterChallenge(challenge: ChallengeEntryState, userId?: string) {
  if (challenge.challenger_score == null || challenge.challenger_id === userId) return false;
  if (challenge.status === 'cancelled' || new Date(challenge.expires_at).getTime() <= Date.now()) return false;
  // Joining a gem wager always requires an explicit acceptance action.
  return !userId || challenge.wager_gems === 0 || (challenge.status === 'accepted' && challenge.opponent_id === userId && challenge.opponent_score == null);
}

export function revengePostUrl(challengerName: string, score: number, target: number, url: string) {
  const result = score > target ? 'Beat' : score === target ? 'Matched' : 'Tried to beat';
  const text = `${result} ${challengerName}'s score on GameZoo. Scored ${score.toLocaleString('en-US')} ${score > target ? '🏆' : '💀'} Can you beat it?`;
  return `https://twitter.com/intent/tweet?${new URLSearchParams({ text, url })}`;
}