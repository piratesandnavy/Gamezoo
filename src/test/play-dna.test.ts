import { describe, it, expect } from 'vitest';
import { applyPlayDna } from '@/lib/play-dna';
import { rollDuelMutation } from '@/lib/pet-mutation';

const day = new Date(2026, 9, 21, 12);

describe('play DNA (rule 1)', () => {
  it('a qualifying run adds +1% DNA', () => {
    expect(applyPlayDna({ ascensionProgress: 10 }, true, day).after).toBe(11);
  });
  it('a non-qualifying run adds nothing', () => {
    expect(applyPlayDna({ ascensionProgress: 10 }, false, day).gain).toBe(0);
  });
  it('only 3 qualifying runs per day earn DNA', () => {
    let t: Record<string, any> = {};
    for (let i = 0; i < 4; i++) t = applyPlayDna(t, true, day).traits;
    expect(t.ascensionProgress).toBe(3);
    expect(applyPlayDna(t, true, new Date(2026, 9, 22, 12)).gain).toBe(1);
  });
  it('play alone stops at 40%', () => {
    expect(applyPlayDna({ ascensionProgress: 40 }, true, day).gain).toBe(0);
  });
});

describe('triage (rule 3)', () => {
  it('a full triage always adds at least +6% DNA and heals', () => {
    const r = rollDuelMutation({ ascensionProgress: 0, wounded: true }, () => 0.99, 'triage', 3);
    expect(r.gain).toBeGreaterThanOrEqual(6);
    expect(r.traits.wounded).toBe(false);
  });
});
