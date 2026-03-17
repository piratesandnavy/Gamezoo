import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface GameLiveStats {
  totalPlays: number;
  avgRating: number | null;
}

/**
 * Fetches aggregated play-count and average rating per game via a DB function.
 * Single RPC call returning ~100 rows instead of scanning all session/rating rows.
 */
export function useGameLiveStats() {
  return useQuery({
    queryKey: ["game-live-stats"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_game_stats");

      if (error) {
        console.error("get_game_stats error:", error);
        return {} as Record<string, GameLiveStats>;
      }

      const stats: Record<string, GameLiveStats> = {};
      for (const row of data ?? []) {
        stats[row.game_id] = {
          totalPlays: Number(row.total_plays) || 0,
          avgRating: row.avg_rating != null ? Number(row.avg_rating) : null,
        };
      }
      return stats;
    },
  });
}
