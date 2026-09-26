import { supabase } from "@/integrations/supabase/client";

/** XP (profile points) granted to the winner of a head-to-head duel. */
export const DUEL_WIN_XP = 50;
/** Pet progression credited to the winner's active pet. */
export const DUEL_WIN_PET_PROGRESS = 2;
export const DUEL_WIN_EVENT = "gamezoo:duel-win-xp";

/**
 * Credits duel-victory rewards: bonus profile XP plus pet progression
 * (counts toward the pet's stage milestones) and a happiness refill.
 * Never throws — duel resolution must not break on a reward failure.
 */
export async function awardDuelWinRewards(userId: string): Promise<number> {
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("points")
      .eq("user_id", userId)
      .maybeSingle();

    if (profile) {
      await supabase
        .from("profiles")
        .update({ points: (profile.points ?? 0) + DUEL_WIN_XP })
        .eq("user_id", userId);
    }

    const { data: pet } = await supabase
      .from("home_pets")
      .select("id, games_played_count")
      .eq("user_id", userId)
      .eq("is_active", true)
      .maybeSingle();

    if (pet) {
      await supabase
        .from("home_pets")
        .update({
          games_played_count: (pet.games_played_count ?? 0) + DUEL_WIN_PET_PROGRESS,
          happiness_value: 100,
          happiness_updated_at: new Date().toISOString(),
        })
        .eq("id", pet.id);
    }

    window.dispatchEvent(
      new CustomEvent(DUEL_WIN_EVENT, { detail: { xp: DUEL_WIN_XP } }),
    );
    return DUEL_WIN_XP;
  } catch {
    return 0;
  }
}
