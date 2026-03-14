import { supabase } from "@/integrations/supabase/client";

export interface AchievementDef {
  key: string;
  label: string;
  emoji: string;
  description: string;
  check: (score: number, meta?: { streak?: number; duration?: number }) => boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    key: "first_play",
    label: "First Steps",
    emoji: "👣",
    description: "Play any game for the first time",
    check: () => true,
  },
  {
    key: "score_100",
    label: "Century",
    emoji: "💯",
    description: "Score 100+ in a single game",
    check: (score) => score >= 100,
  },
  {
    key: "score_500",
    label: "Half Grand",
    emoji: "🔥",
    description: "Score 500+ in a single game",
    check: (score) => score >= 500,
  },
  {
    key: "score_1000",
    label: "Grand Master",
    emoji: "👑",
    description: "Score 1000+ in a single game",
    check: (score) => score >= 1000,
  },
  {
    key: "speed_demon",
    label: "Speed Demon",
    emoji: "⚡",
    description: "Score 200+ in under 30 seconds",
    check: (score, meta) => score >= 200 && (meta?.duration ?? 999) < 30,
  },
  {
    key: "marathon",
    label: "Marathon",
    emoji: "🏃",
    description: "Play a single game for 5+ minutes",
    check: (_score, meta) => (meta?.duration ?? 0) >= 300,
  },
];

/**
 * Check which achievements were just unlocked for a game session.
 * Returns only NEW achievements (not previously earned).
 */
export async function checkAchievements(
  userId: string,
  gameId: string,
  score: number,
  meta?: { streak?: number; duration?: number }
): Promise<AchievementDef[]> {
  // Fetch existing achievements for this user+game
  const { data: existing } = await supabase
    .from("game_achievements" as any)
    .select("achievement_key")
    .eq("user_id", userId)
    .eq("game_id", gameId);

  const earnedKeys = new Set(
    (existing as any[] | null)?.map((e: any) => e.achievement_key) ?? []
  );

  // Find new unlocks
  const newAchievements = ACHIEVEMENTS.filter(
    (a) => !earnedKeys.has(a.key) && a.check(score, meta)
  );

  // Insert new achievements
  if (newAchievements.length > 0) {
    await supabase.from("game_achievements" as any).insert(
      newAchievements.map((a) => ({
        user_id: userId,
        game_id: gameId,
        achievement_key: a.key,
      })) as any
    );
  }

  return newAchievements;
}

/** Fetch all achievements for a user across all games */
export async function fetchUserAchievements(userId: string) {
  const { data } = await supabase
    .from("game_achievements" as any)
    .select("game_id, achievement_key, unlocked_at")
    .eq("user_id", userId)
    .order("unlocked_at", { ascending: false });

  return (data as any[] | null) ?? [];
}
