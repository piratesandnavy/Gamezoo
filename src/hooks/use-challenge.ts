import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export interface Challenge {
  id: string;
  game_id: string;
  challenger_id: string;
  opponent_id: string | null;
  wager_gems: number;
  challenger_score: number | null;
  opponent_score: number | null;
  status: string;
  winner_id: string | null;
  expires_at: string;
  created_at: string;
}

const ACTIVE_CHALLENGE_KEY = "gamezoo_active_challenge";

/** Store active challenge ID in localStorage so GamePage knows we're in challenge mode */
export function setActiveChallengeId(challengeId: string | null) {
  if (challengeId) {
    localStorage.setItem(ACTIVE_CHALLENGE_KEY, challengeId);
  } else {
    localStorage.removeItem(ACTIVE_CHALLENGE_KEY);
  }
}

export function getActiveChallengeId(): string | null {
  return localStorage.getItem(ACTIVE_CHALLENGE_KEY);
}

export function useChallenge() {
  const { user, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  /** Create a new challenge — deducts gems immediately */
  const createChallenge = useCallback(async (gameId: string, wagerGems: number, score?: number, message?: string): Promise<string | null> => {
    if (!user) return null;
    if ((user.gems ?? 0) < wagerGems) {
      toast.error("Not enough gems!");
      return null;
    }

    // Deduct gems (escrow)
    const { error: gemErr } = await supabase
      .from("profiles")
      .update({ gems: (user.gems ?? 0) - wagerGems })
      .eq("user_id", user.id);
    if (gemErr) { toast.error("Failed to deduct gems"); return null; }

    const insertPayload: any = { challenger_id: user.id, game_id: gameId, wager_gems: wagerGems };
    if (score != null) insertPayload.challenger_score = score;
    if (message) insertPayload.challenger_message = message;

    const { data, error } = await supabase
      .from("challenges")
      .insert(insertPayload)
      .select("id")
      .single();

    if (error || !data) { toast.error("Failed to create challenge"); return null; }

    await refreshProfile();
    return data.id;
  }, [user, refreshProfile]);

  /** Accept a challenge — deducts opponent gems, sets status to accepted */
  const acceptChallenge = useCallback(async (challengeId: string): Promise<boolean> => {
    if (!user) return false;

    // Fetch challenge
    const { data: c } = await supabase
      .from("challenges")
      .select("*")
      .eq("id", challengeId)
      .single();

    if (!c || c.status !== "open") {
      toast.error("Challenge is no longer available");
      return false;
    }

    if (new Date(c.expires_at) < new Date()) {
      toast.error("Challenge has expired");
      return false;
    }

    if (c.challenger_id === user.id) {
      toast.error("You can't accept your own challenge!");
      return false;
    }

    if ((user.gems ?? 0) < c.wager_gems) {
      toast.error(`You need ${c.wager_gems} gems to accept this challenge`);
      return false;
    }

    // Deduct gems
    const { error: gemErr } = await supabase
      .from("profiles")
      .update({ gems: (user.gems ?? 0) - c.wager_gems })
      .eq("user_id", user.id);
    if (gemErr) { toast.error("Failed to deduct gems"); return false; }

    // Update challenge
    const { error } = await supabase
      .from("challenges")
      .update({ opponent_id: user.id, status: "accepted" })
      .eq("id", challengeId);

    if (error) { toast.error("Failed to accept challenge"); return false; }

    await refreshProfile();
    setActiveChallengeId(challengeId);
    return true;
  }, [user, refreshProfile]);

  /** Submit score for a challenge. Returns resolved challenge data if both scores are in. */
  const submitChallengeScore = useCallback(async (challengeId: string, score: number): Promise<any | null> => {
    if (!user) return null;

    const { data: c } = await supabase
      .from("challenges")
      .select("*")
      .eq("id", challengeId)
      .single();

    if (!c || c.status !== "accepted") return null;

    const isChallenger = c.challenger_id === user.id;
    const updateField = isChallenger ? "challenger_score" : "opponent_score";

    await supabase
      .from("challenges")
      .update({ [updateField]: score })
      .eq("id", challengeId);

    // Check if both scores are now in — if so, resolve
    const otherScore = isChallenger ? c.opponent_score : c.challenger_score;
    if (otherScore !== null) {
      // Both scores submitted — resolve via DB function
      await supabase.rpc("resolve_challenge", { challenge_id: challengeId });
      await refreshProfile();

      // Fetch resolved challenge + both usernames (2 reads, but only on resolution)
      const { data: resolved } = await supabase
        .from("challenges")
        .select("*")
        .eq("id", challengeId)
        .single();

      if (resolved) {
        const [p1, p2] = await Promise.all([
          supabase.from("profiles").select("username").eq("user_id", resolved.challenger_id).single(),
          resolved.opponent_id
            ? supabase.from("profiles").select("username").eq("user_id", resolved.opponent_id).single()
            : Promise.resolve({ data: null }),
        ]);

        setActiveChallengeId(null);
        queryClient.invalidateQueries({ queryKey: ["my-challenges"] });

        return {
          ...resolved,
          challengerName: p1.data?.username || "Player",
          opponentName: p2.data?.username || "Opponent",
        };
      }
    } else {
      toast.success("Score submitted! Waiting for opponent...");
    }

    setActiveChallengeId(null);
    queryClient.invalidateQueries({ queryKey: ["my-challenges"] });
    return null;
  }, [user, refreshProfile, queryClient]);

  /** Cancel an open challenge (refunds gems via DB function) */
  const cancelChallenge = useCallback(async (challengeId: string): Promise<boolean> => {
    if (!user) return false;
    const { error } = await supabase.rpc("cancel_challenge", { challenge_id: challengeId });
    if (error) {
      toast.error(error.message || "Failed to cancel challenge");
      return false;
    }
    toast.success("Challenge cancelled — gems refunded! 💎");
    await refreshProfile();
    queryClient.invalidateQueries({ queryKey: ["my-challenges"] });
    return true;
  }, [user, refreshProfile, queryClient]);

  /** Delete a completed challenge from the list */
  const deleteChallenge = useCallback(async (challengeId: string): Promise<boolean> => {
    if (!user) return false;
    const { error } = await supabase.from("challenges").delete().eq("id", challengeId);
    if (error) {
      toast.error("Failed to delete challenge");
      return false;
    }
    queryClient.invalidateQueries({ queryKey: ["my-challenges"] });
    return true;
  }, [user, queryClient]);

  return { createChallenge, acceptChallenge, submitChallengeScore, cancelChallenge, deleteChallenge };
}

/** Fetch user's challenges (used in Profile) */
export function useMyChallenges() {
  const { user } = useAuth();
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    const { data } = await supabase
      .from("challenges")
      .select("*")
      .or(`challenger_id.eq.${user.id},opponent_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(20);
    setChallenges((data as Challenge[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetch(); }, [fetch]);

  return { challenges, loading, refetch: fetch };
}
