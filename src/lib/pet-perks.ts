import { supabase } from '@/integrations/supabase/client';
import { getPetBounty } from '@/lib/pet-bounties';

/**
 * Companion perks — taking care of your home pet gives real gameplay rewards.
 *
 *  • Energy Synergy   — energy >= 80%     → +10% gems
 *  • Happiness Surge  — happiness >= 80%  → +15% XP
 *  • Craving Resonance — playing the pet's craved game → +20% XP
 */

export const PERK_THRESHOLD = 80;
export const ENERGY_GEM_BONUS = 0.1;
export const HAPPY_XP_BONUS = 0.15;
export const CRAVING_XP_BONUS = 0.2;

export interface PetPerks {
  /** Whether a live, un-seized pet was found. */
  hasPet: boolean;
  petName: string;
  energy: number;
  happiness: number;
  /** Multiplier applied to gems (1 = no bonus). */
  gemMultiplier: number;
  /** Multiplier applied to XP (1 = no bonus). */
  xpMultiplier: number;
  energyPerk: boolean;
  happyPerk: boolean;
  cravingPerk: boolean;
  /** Short display labels for active perks, e.g. ["+10% 💎", "+15% XP"]. */
  labels: string[];
}

export const NO_PERKS: PetPerks = {
  hasPet: false,
  petName: '',
  energy: 0,
  happiness: 0,
  gemMultiplier: 1,
  xpMultiplier: 1,
  energyPerk: false,
  happyPerk: false,
  cravingPerk: false,
  labels: [],
};

/** Depletion rates mirrored from useHomePet (per hour). */
const RATE_NOURISHMENT = 100 / 8;
const RATE_HAPPINESS = 100 / 4;

function decay(value: number, updatedAt: string | null, ratePerHour: number): number {
  if (!updatedAt || ratePerHour === 0) return value;
  const hours = (Date.now() - new Date(updatedAt).getTime()) / 3_600_000;
  return Math.max(0, Math.min(100, value - hours * ratePerHour));
}

function restNow(value: number, updatedAt: string | null): number {
  const h = new Date().getHours();
  if (h >= 6 && h < 22) return Math.min(100, value);
  if (!updatedAt) return value;
  const hours = (Date.now() - new Date(updatedAt).getTime()) / 3_600_000;
  return Math.max(0, Math.min(100, value - hours * (100 / 8)));
}

/** Pure perk computation from already-resolved stats. */
export function computePetPerks(args: {
  petName: string;
  nourishment: number;
  rest: number;
  happiness: number;
  cravingMatch: boolean;
}): PetPerks {
  // Energy leans on food (the stat the player can top up any time) with rest
  // as a secondary factor, so a well-fed pet can realistically reach the perk.
  const energy = Math.round(args.nourishment * 0.7 + args.rest * 0.3);
  const happiness = Math.round(args.happiness);

  const energyPerk = energy >= PERK_THRESHOLD;
  const happyPerk = happiness >= PERK_THRESHOLD;
  const cravingPerk = args.cravingMatch;

  const labels: string[] = [];
  if (energyPerk) labels.push('+10% 💎');
  if (happyPerk) labels.push('+15% XP');
  if (cravingPerk) labels.push('+20% XP 🔥');

  return {
    hasPet: true,
    petName: args.petName,
    energy,
    happiness,
    gemMultiplier: 1 + (energyPerk ? ENERGY_GEM_BONUS : 0),
    xpMultiplier: 1 + (happyPerk ? HAPPY_XP_BONUS : 0) + (cravingPerk ? CRAVING_XP_BONUS : 0),
    energyPerk,
    happyPerk,
    cravingPerk,
    labels,
  };
}

/**
 * Load the user's active pet and resolve its current perks for a given game.
 * Never throws — returns NO_PERKS on any failure or for guests.
 */
export async function fetchPetPerks(userId: string | undefined, gameId?: string): Promise<PetPerks> {
  if (!userId) return NO_PERKS;
  try {
    const { data } = await supabase
      .from('home_pets')
      .select(
        'name, dominant_mood, seized_at, donated_at, nourishment_value, nourishment_updated_at, happiness_value, happiness_updated_at, rest_value, rest_updated_at',
      )
      .eq('user_id', userId)
      .eq('is_active', true)
      .maybeSingle();

    if (!data || data.seized_at || (data as any).donated_at) return NO_PERKS;

    const nourishment = decay(
      Number(data.nourishment_value ?? 100),
      data.nourishment_updated_at,
      RATE_NOURISHMENT,
    );
    const happiness = decay(
      Number(data.happiness_value ?? 100),
      data.happiness_updated_at,
      RATE_HAPPINESS,
    );
    const rest = restNow(Number(data.rest_value ?? 100), data.rest_updated_at);

    let cravingMatch = false;
    if (gameId) {
      try {
        const bounty = getPetBounty(data.dominant_mood ?? null, data.name || 'Your pet');
        cravingMatch = !!bounty && bounty.gameId === gameId;
      } catch {
        cravingMatch = false;
      }
    }

    return computePetPerks({
      petName: data.name || 'Your pet',
      nourishment,
      rest,
      happiness,
      cravingMatch,
    });
  } catch {
    return NO_PERKS;
  }
}
