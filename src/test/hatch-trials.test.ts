import { describe, it, expect, beforeEach, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));
import { hatchGoal, hatchTrialUrl, type HatchTrial } from '@/lib/hatch-trials';
import { animalFromCollectibleGameId, getAnimalById } from '@/lib/pixel-animals';
import { awardGuestPetIfFirstGame, guestHatchGoal, readGuestPet } from '@/lib/guest-pet';

const trial: HatchTrial = { id: 'trial', collectible_id: 'card', pet_id: null, game_id: 'flap-dash', difficulty: 'hard', target_score: 12, rarity: 'rare' };
describe('Mystery hatch contracts', () => {
  beforeEach(() => localStorage.clear());
  it('keeps the guest five-pipe gate and rejects unrelated games', () => {
    expect(awardGuestPetIfFirstGame('flap-dash', 0)).toBe(false);
    expect(awardGuestPetIfFirstGame('flap-dash', 4)).toBe(false);
    expect(awardGuestPetIfFirstGame('checkers', 1000)).toBe(false);
    expect(readGuestPet()).toBeNull();
    expect(awardGuestPetIfFirstGame('flap-dash', 5)).toBe(true);
    expect(getAnimalById(readGuestPet()?.species ?? '')?.rarity).toBe('common');
  });
  it('offers the starter hatch mission only for Flap Dash', () => {
    expect(guestHatchGoal('flap-dash')).toEqual({ target: 5, unit: 'pipes' });
    for (const game of ['snake', 'breakout', 'pacman', 'checkers', 'flap-dash-extra']) {
      expect(guestHatchGoal(game)).toBeNull();
    }
  });
  it('uses genre-appropriate hatch goals and stable trial links', () => {
    expect(hatchGoal(trial)).toBe('Reach 12 pipes');
    expect(hatchGoal({ ...trial, game_id: 'checkers' })).toBe('Win the match');
    expect(hatchGoal({ ...trial, game_id: 'breakout' })).toBe('Reach 12 points');
    expect(hatchTrialUrl(trial)).toBe('/game/flap-dash?hatch=trial');
  });
  it('classifies real-world and mythical pets correctly', () => {
    for (const id of ['giraffe', 'shark', 'elephant', 'kangaroo']) expect(getAnimalById(id)?.rarity).toBe('rare');
    expect(getAnimalById('parrot')?.rarity).toBe('common');
    expect(getAnimalById('unicorn')?.rarity).toBe('epic');
    expect(getAnimalById('dragon')?.rarity).toBe('legendary');
  });
  it('preserves hyphenated species without confusing rabbit variants', () => {
    expect(animalFromCollectibleGameId('welcome-gift-white-rabbit')?.id).toBe('white-rabbit');
    expect(animalFromCollectibleGameId('vip-cosmic-whale')?.id).toBe('cosmic-whale');
    expect(animalFromCollectibleGameId('guest-hatch-rabbit')?.id).toBe('rabbit');
  });
});