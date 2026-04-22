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
 * Compute whether a session counts as a "rescue win" — meaningful effort,
 * not just an explicit `is_win` flag. Decrements the shelter community-service
 * counter. Order:
 *  1. explicit isWin === true
 *  2. score >= personal best * 0.7
 *  3. score >= rescueThreshold from games-data.ts (fallback 100)
 */
async function computeDerivedWin(
  userId: string,
  gameId: string,
  score: number,
  isWin?: boolean,
): Promise<boolean> {
  if (isWin === true) return true;
  if (score <= 0) return false;

  try {
    // Personal best from past sessions
    const { data: pbRow } = await supabase
      .from("game_sessions")
      .select("score")
      .eq("user_id", userId)
      .eq("game_id", gameId)
      .order("score", { ascending: false })
      .limit(1)
      .maybeSingle();

    const pb = pbRow?.score ?? 0;
    if (pb > 0 && score >= pb * 0.7) return true;

    // Static threshold fallback
    const { GAMES } = await import("@/lib/games-data");
    const game = GAMES.find((g) => g.id === gameId);
    const threshold = (game as any)?.rescueThreshold ?? 100;
    return score >= threshold;
  } catch {
    return score >= 100;
  }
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

      // Compute derived win BEFORE insert so the row reflects rescue eligibility
      const derivedWin = await computeDerivedWin(user.id, gameId, score, isWin);

      const { error } = await supabase.from("game_sessions").insert([{
        user_id: user.id,
        game_id: gameId,
        score,
        is_win: derivedWin,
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
