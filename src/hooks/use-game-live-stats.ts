import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface GameLiveStats {
  totalPlays: number;
  avgRating: number | null;
}

/**
 * Fetches real play-count and average rating for every game from the DB.
 * Shared across all GameCard instances via React Query cache (staleTime: 5 min).
 */
export function useGameLiveStats() {
  return useQuery({
    queryKey: ["game-live-stats"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      // Fetch play counts and ratings in parallel
      const [sessionsRes, ratingsRes] = await Promise.all([
        supabase.from("game_sessions").select("game_id"),
        supabase.from("game_ratings").select("game_id, rating"),
      ]);

      const playCounts: Record<string, number> = {};
      if (sessionsRes.data) {
        for (const s of sessionsRes.data) {
          playCounts[s.game_id] = (playCounts[s.game_id] || 0) + 1;
        }
      }

      const ratingAcc: Record<string, { sum: number; count: number }> = {};
      if (ratingsRes.data) {
        for (const r of ratingsRes.data) {
          if (!ratingAcc[r.game_id]) ratingAcc[r.game_id] = { sum: 0, count: 0 };
          ratingAcc[r.game_id].sum += r.rating;
          ratingAcc[r.game_id].count += 1;
        }
      }

      const stats: Record<string, GameLiveStats> = {};
      const allIds = new Set([...Object.keys(playCounts), ...Object.keys(ratingAcc)]);
      for (const id of allIds) {
        const acc = ratingAcc[id];
        stats[id] = {
          totalPlays: playCounts[id] || 0,
          avgRating: acc ? Math.round((acc.sum / acc.count) * 10) / 10 : null,
        };
      }
      return stats;
    },
  });
}
