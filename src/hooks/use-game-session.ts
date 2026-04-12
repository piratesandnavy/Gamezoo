import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useQueryClient } from "@tanstack/react-query";
import type { Json } from "@/integrations/supabase/types";

const RECENT_GAMES_KEY = "gamezoo_recent_games";
const MAX_RECENT = 6;

interface SaveSessionParams {
  gameId: string;
  score: number;
  isWin?: boolean;
  durationSeconds?: number;
  metadata?: Record<string, Json>;
  deviceType?: string;
}

/**
 * Shared hook for saving game sessions.
 * - Writes 1 row to game_sessions on game over (single DB call)
 * - Updates localStorage for "Continue Playing" (zero DB reads)
 * - Invalidates relevant queries with staleTime protection
 *
 * Use in every game component's game-over handler.
 */
export function useGameSession() {
  const { user, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  const saveSession = useCallback(
    async ({ gameId, score, isWin, durationSeconds, metadata, deviceType }: SaveSessionParams) => {
      // 1. Update localStorage immediately (free, no DB call)
      try {
        const raw = localStorage.getItem(RECENT_GAMES_KEY);
        const recent: string[] = raw ? JSON.parse(raw) : [];
        const updated = [gameId, ...recent.filter((id) => id !== gameId)].slice(0, MAX_RECENT);
        localStorage.setItem(RECENT_GAMES_KEY, JSON.stringify(updated));
      } catch {
        // localStorage unavailable — no-op
      }

      // 2. Insert session to DB (single write — trigger updates profile automatically)
      if (!user?.id) return;

      const { error } = await supabase.from("game_sessions").insert([{
        user_id: user.id,
        game_id: gameId,
        score,
        is_win: isWin ?? false,
        duration_seconds: durationSeconds ?? 0,
        metadata: metadata ?? {},
        device_type: deviceType ?? null,
      } as any]);

      if (error) {
        console.error("Failed to save game session:", error.message);
        return;
      }

      // 3. Refresh profile to pick up trigger-updated points/streak/level
      await refreshProfile();

      // 4. Soft-invalidate queries
      queryClient.invalidateQueries({ queryKey: ["popular-games"] });
      queryClient.invalidateQueries({ queryKey: ["recently-played", user.id] });
      queryClient.invalidateQueries({ queryKey: ["game-stats", gameId] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard", gameId] });
    },
    [user?.id, queryClient, refreshProfile]
  );

  return { saveSession };
}

/** Read recent game IDs from localStorage (zero DB calls). */
export function getRecentGamesFromStorage(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_GAMES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
