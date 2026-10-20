import { describe, expect, it } from 'vitest';
import { comparePersonalBest, resolveGameOutcome } from '@/lib/game-result';

describe('game outcome rules', () => {
  it('keeps a completed spa visit successful rather than a loss', () => {
    expect(resolveGameOutcome('complete')).toBe('complete');
  });
  it('honors explicit victories', () => {
    expect(resolveGameOutcome(undefined, true)).toBe('win');
  });
  it('honors explicit losses', () => {
    expect(resolveGameOutcome(undefined, false)).toBe('loss');
  });
  it('does not invent a loss for a score-only finish', () => {
    expect(resolveGameOutcome()).toBe('finished');
  });
});

describe('personal best comparison', () => {
  it('recognizes improvement against the best BEFORE the current session', () => {
    expect(comparePersonalBest(120, 100).isNewBest).toBe(true);
  });
  it('does not treat a tie as a new record', () => {
    expect(comparePersonalBest(100, 100)).toEqual({ isNewBest: false, isTiedBest: true, gap: 0 });
  });
  it('does not invent a previous record for a first game', () => {
    expect(comparePersonalBest(60, null).isNewBest).toBe(false);
  });
  it('reports the concrete gap to the previous best', () => {
    expect(comparePersonalBest(95, 100).gap).toBe(5);
  });
});