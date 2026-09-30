/** Mirrors public.duel_rank_tier: Elo rating → ladder tier. */
export const RANK_TIERS = [
  { name: 'Celestial', min: 1800 },
  { name: 'Diamond', min: 1600 },
  { name: 'Platinum', min: 1400 },
  { name: 'Gold', min: 1250 },
  { name: 'Silver', min: 1100 },
  { name: 'Bronze', min: 0 },
] as const;

export function rankFor(rating: number) {
  const i = RANK_TIERS.findIndex((t) => rating >= t.min);
  const tier = RANK_TIERS[i];
  const next = i > 0 ? RANK_TIERS[i - 1] : null;
  return { tier: tier.name, next: next?.name ?? null, toNext: next ? next.min - rating : 0 };
}
