import { describe, expect, it } from 'vitest';
import { canAutoEnterChallenge, CHALLENGE_COUNTDOWN_SECONDS, revengePostUrl } from '@/lib/challenge-entry';

const challenge = { status: 'open', wager_gems: 0, challenger_score: 2450, challenger_id: 'host', opponent_id: null, opponent_score: null, expires_at: '2099-01-01T00:00:00Z' };
describe('link-first challenge rules', () => {
  it('counts down for three seconds', () => expect(CHALLENGE_COUNTDOWN_SECONDS).toBe(3));
  it('automatically enters a free scored challenge', () => expect(canAutoEnterChallenge(challenge, 'visitor')).toBe(true));
  it('never automatically accepts a wager', () => expect(canAutoEnterChallenge({ ...challenge, wager_gems: 50 }, 'visitor')).toBe(false));
  it('lets guests play a wager link as an unpaid score attempt', () => expect(canAutoEnterChallenge({ ...challenge, wager_gems: 50 })).toBe(true));
  it('allows an already accepted wager run without charging again', () => expect(canAutoEnterChallenge({ ...challenge, status: 'accepted', wager_gems: 50, opponent_id: 'visitor' }, 'visitor')).toBe(true));
  it('does not replay an already submitted wager automatically', () => expect(canAutoEnterChallenge({ ...challenge, status: 'accepted', wager_gems: 50, opponent_id: 'visitor', opponent_score: 10 }, 'visitor')).toBe(false));
  it('does not automatically launch the host own challenge', () => expect(canAutoEnterChallenge(challenge, 'host')).toBe(false));
  it('does not launch a scoreless challenge', () => expect(canAutoEnterChallenge({ ...challenge, challenger_score: null })).toBe(false));
  it('does not launch a cancelled challenge', () => expect(canAutoEnterChallenge({ ...challenge, status: 'cancelled' })).toBe(false));
  it('does not launch an expired challenge', () => expect(canAutoEnterChallenge({ ...challenge, expires_at: '2000-01-01T00:00:00Z' })).toBe(false));
  it('shares the actual opponent name, score and original challenge', () => {
    const url = new URL(revengePostUrl('Mostafa', 1840, 2450, 'https://www.gamezoo.app/challenge/abc'));
    expect(url.searchParams.get('text')).toBe("Tried to beat Mostafa's score on GameZoo. Scored 1,840 💀 Can you beat it?");
    expect(url.searchParams.get('url')).toBe('https://www.gamezoo.app/challenge/abc');
  });
});