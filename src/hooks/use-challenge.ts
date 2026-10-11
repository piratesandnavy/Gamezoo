import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { awardDuelWinRewards } from "@/lib/duel-rewards";
import { markDuelSeen } from "@/components/DuelSettlementAlert";
import { getLastDifficulty } from "@/lib/duel-difficulty";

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
  wager_label?: string | null;
  challenge_slug?: string | null;
  challenger_message?: string | null;
}

const ACTIVE_CHALLENGE_KEY = "gamezoo_active_challenge";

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

function generateSlug(username: string, gameId: string): string {
  const shortId = Math.random().toString(36).substring(2, 8);
  return `${username}-${gameId}-${shortId}`;
}

export function useChallenge() {
  const { user, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  const createChallenge = useCallback(async (
    gameId: string, wagerGems: number, score?: number, message?: string, wagerLabel?: string, difficulty?: string
  ): Promise<{ id: string; slug: string } | null> => {
    if (!user) return null;
    if ((user.gems ?? 0) < wagerGems) {
      toast.error("Not enough gems!");
      return null;
    }

    const { error: gemErr } = await supabase
      .from("profiles")
      .update({ gems: (user.gems ?? 0) - wagerGems })
      .eq("user_id", user.id);
    if (gemErr) { toast.error("Failed to deduct gems"); return null; }

    const slug = generateSlug(user.username || "player", gameId);

    const insertPayload: any = {
      challenger_id: user.id,
      game_id: gameId,
      wager_gems: wagerGems,
      challenge_slug: slug,
    };
    if (score != null) insertPayload.challenger_score = score;
    if (message) insertPayload.challenger_message = message;
    if (wagerLabel) insertPayload.wager_label = wagerLabel;
    const lockedDifficulty = difficulty ?? getLastDifficulty(gameId);
    if (lockedDifficulty) insertPayload.difficulty = lockedDifficulty;

    const { data, error } = await supabase
      .from("challenges")
      .insert(insertPayload)
      .select("id")
      .single();

    if (error || !data) { toast.error("Failed to create challenge"); return null; }

    await refreshProfile();
    return { id: data.id, slug };
  }, [user, refreshProfile]);

  const acceptChallenge = useCallback(async (challengeId: string): Promise<boolean> => {
    if (!user) return false;

    const { data: c } = await supabase
      .from("challenges")
      .select("*")
      .eq("id", challengeId)
      .single();

    if (!c || c.status !== "open") {
      toast.error("Challenge is no longer available");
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

    const { error } = await supabase.rpc("accept_challenge" as any, { _challenge_id: challengeId });
    if (error) { toast.error(error.message || "Failed to accept challenge"); return false; }

    await refreshProfile();
    setActiveChallengeId(challengeId);
    return true;
  }, [user, refreshProfile]);

  const submitChallengeScore = useCallback(async (challengeId: string, score: number): Promise<any | null> => {
    if (!user) return null;

    const { data: c } = await supabase
      .from("challenges")
      .select("*")
      .eq("id", challengeId)
      .single();

    if (!c) return null;

    const isChallenger = c.challenger_id === user.id;

    // One play per player per duel — replays never overwrite a locked score.
    const myScore = isChallenger ? c.challenger_score : (c.opponent_id === user.id ? c.opponent_score : null);
    if (myScore !== null) {
      toast.error("You already played this duel.", {
        description: `Your ${Number(myScore).toLocaleString()} is locked in — each duel can only be played once.`,
      });
      setActiveChallengeId(null);
      return null;
    }

    // Creator playing their first turn on a scoreless challenge (open or accepted).
    if (isChallenger && c.challenger_score === null && (c.status === "open" || c.status === "accepted")) {
      await supabase.from("challenges").update({ challenger_score: score }).eq("id", challengeId);
      if (c.status === "open" || c.opponent_score === null) {
        setActiveChallengeId(null);
        queryClient.invalidateQueries({ queryKey: ["my-challenges"] });
        return { ...c, challenger_score: score, pending: true, challengerName: user.username || "You" };
      }
    } else {
      if (c.status !== "accepted") {
        toast.error("This duel wasn't active, so your score couldn't count.", {
          description: c.status === "completed" ? "It was already settled." : "The challenge was never accepted — your gems were not taken.",
        });
        setActiveChallengeId(null);
        return null;
      }
    }

    const updateField = isChallenger ? "challenger_score" : "opponent_score";

    if (!(isChallenger && c.challenger_score === null)) {
      await supabase
        .from("challenges")
        .update({ [updateField]: score })
        .eq("id", challengeId);
    }

    const otherScore = isChallenger ? c.opponent_score : c.challenger_score;
    if (otherScore !== null) {
      const readRating = async () => {
        const { data: p } = await supabase.from("home_pets").select("duel_rating")
          .eq("user_id", user.id).eq("is_active", true).maybeSingle();
        return (p as any)?.duel_rating as number | undefined;
      };
      const ratingBefore = await readRating();
      await supabase.rpc("resolve_challenge", { challenge_id: challengeId });
      await refreshProfile();

      const { data: resolved } = await supabase
        .from("challenges")
        .select("*")
        .eq("id", challengeId)
        .single();

      // Pet rescue: a challenge win counts as 2 wins toward the shelter counter.
      if (resolved && resolved.winner_id === user.id) {
        try {
          await supabase.from("game_sessions").insert([{
            user_id: user.id,
            game_id: resolved.game_id,
            score: 0,
            is_win: true,
            duration_seconds: 0,
            metadata: { source: "challenge_win", challenge_id: challengeId } as any,
          } as any]);
        } catch (e) {
          console.warn("Challenge bonus rescue session insert failed", e);
        }

        // Duel XP + pet progress are credited server-side in resolve_challenge
        // (so the winner gets it even when they weren't the last to play).
        const xp = await awardDuelWinRewards(user.id);
        toast.success(`Duel won! +${xp} XP for you and your pet 🏆`);
        await refreshProfile();
      }

      if (resolved) {
        const ids = [resolved.challenger_id, resolved.opponent_id].filter(Boolean) as string[];
        const { data: names } = await supabase.rpc("get_public_profiles", { _ids: ids });
        const nameOf = (id?: string | null) => (names as any[] | null)?.find((n) => n.user_id === id) ?? null;
        const p1 = { data: nameOf(resolved.challenger_id) };
        const p2 = { data: resolved.opponent_id ? nameOf(resolved.opponent_id) : null };

        setActiveChallengeId(null);
        markDuelSeen(resolved.id);
        queryClient.invalidateQueries({ queryKey: ["my-challenges"] });

        const ratingAfter = await readRating();
        return {
          ...resolved,
          ratingBefore,
          ratingAfter,
          challengerName: p1.data?.username || "Player",
          opponentName: p2.data?.username || "Opponent",
        };
      }
    } else {
      setActiveChallengeId(null);
      queryClient.invalidateQueries({ queryKey: ["my-challenges"] });
      return { ...c, [updateField]: score, pending: true };
    }

    setActiveChallengeId(null);
    queryClient.invalidateQueries({ queryKey: ["my-challenges"] });
    return null;
  }, [user, refreshProfile, queryClient]);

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
