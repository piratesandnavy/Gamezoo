import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { useQueryClient } from "@tanstack/react-query";
import type { Json } from "@/integrations/supabase/types";
import { getGamePayout } from "@/lib/games-data";
import {
  DAILY_GEM_CAP_PER_GAME,
  DAILY_GEM_CAP_TOTAL,
  CAP_HIT_MESSAGES,
  gemsFromScore,
  xpFromSession,
} from "@/lib/economy";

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
 * Result returned from saveSession so callers (e.g. ResultCard) can
 * render an accurate MotivationReceipt without re-querying.
 */
export interface SaveSessionResult {
  gameId?: string;
  saved?: boolean;
  previousPersonalBest?: number | null;
  /** Raw score the user actually achieved. */
  rawScore: number;
  hatchCompleted?: boolean;
  hatchError?: string;
  /** Gems awarded after per-game tuning + caps. */
  gemsAwarded: number;
  /** XP awarded (baseXP + score), never capped. */
  xpAwarded: number;
  /** Cap notice copy if a cap blocked gems. */
  capNotice: string | null;
  /** Per-game normalized score actually written to DB (drives the trigger). */
  normalizedScore: number;
  /** Companion perk breakdown (bonus gems/XP from the home pet's care stats). */
  petBonus?: {
    petName: string;
    bonusGems: number;
    bonusXp: number;
    labels: string[];
  } | null;
  /** Dragon DNA % earned by this run (rule 1: play any game). */
  dnaGain?: number;
  dnaAfter?: number;
}

/** Rule 1: credit a small DNA trickle to the active (or guest) pet. Never throws. */
async function creditPlayDna(userId: string | undefined, qualifies: boolean): Promise<{ gain: number; after: number }> {
  try {
    const { applyPlayDna } = await import("@/lib/play-dna");
    if (!userId) {
      const { readGuestPet, writeGuestPet } = await import("@/lib/guest-pet");
      const g = readGuestPet();
      if (!g) return { gain: 0, after: 0 };
      const r = applyPlayDna(g.mutationTraits, qualifies);
      if (r.gain > 0) {
        writeGuestPet({ ...g, mutationTraits: r.traits });
        window.dispatchEvent(new CustomEvent("gamezoo:pet-mutated", { detail: r.traits }));
      }
      return { gain: r.gain, after: r.after };
    }
    if (!qualifies) return { gain: 0, after: 0 };
    const { data: pet } = await supabase.from("home_pets").select("id, mutation_traits, stage")
      .eq("user_id", userId).eq("is_active", true).limit(1).maybeSingle();
    if (!pet || pet.stage === "dormant") return { gain: 0, after: 0 };
    const r = applyPlayDna(pet.mutation_traits as Record<string, any>, true);
    if (r.gain <= 0) return { gain: 0, after: r.after };
    const { error } = await supabase.from("home_pets").update({ mutation_traits: r.traits }).eq("id", pet.id);
    if (error) return { gain: 0, after: r.before };
    window.dispatchEvent(new CustomEvent("gamezoo:pet-mutated", { detail: r.traits }));
    return { gain: r.gain, after: r.after };
  } catch { return { gain: 0, after: 0 }; }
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
 * Sum gems awarded today for cap enforcement. Approximated from sessions
 * by re-applying gemsFromScore with each session's per-game tuning.
 */
async function getTodaysGemTotals(userId: string): Promise<{
  totalGems: number;
  perGameGems: Record<string, number>;
}> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const { data, error } = await supabase
    .from("game_sessions")
    .select("game_id, score")
    .eq("user_id", userId)
    .gte("played_at", startOfDay.toISOString());

  if (error || !data) return { totalGems: 0, perGameGems: {} };

  const perGame: Record<string, number> = {};
  let total = 0;
  for (const row of data) {
    const tune = getGamePayout(row.game_id);
    const g = gemsFromScore(row.score ?? 0, tune.scoreToGems);
    perGame[row.game_id] = (perGame[row.game_id] ?? 0) + g;
    total += g;
  }
  return { totalGems: total, perGameGems: perGame };
}

/**
 * Shared hook for saving game sessions.
 * - Writes 1 row to game_sessions on game over (single DB call)
 * - Updates localStorage for "Continue Playing" (zero DB reads)
 * - Applies per-game payout tuning + daily caps client-side by
 *   normalizing the score *written to DB* (the SQL trigger keeps its
 *   simple gems = score/100 formula — we just feed it a normalized score).
 * - Invalidates relevant queries.
 *
 * Returns a SaveSessionResult so callers can render a MotivationReceipt.
 */
export function useGameSession() {
  const { user, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  const saveSession = useCallback(
    async ({
      gameId,
      score,
      isWin,
      durationSeconds,
      metadata,
      deviceType,
    }: SaveSessionParams): Promise<SaveSessionResult> => {
      // 1. Update localStorage immediately (free, no DB call)
      try {
        const raw = localStorage.getItem(RECENT_GAMES_KEY);
        const recent: string[] = raw ? JSON.parse(raw) : [];
        const updated = [gameId, ...recent.filter((id) => id !== gameId)].slice(0, MAX_RECENT);
        localStorage.setItem(RECENT_GAMES_KEY, JSON.stringify(updated));
      } catch {
        // localStorage unavailable — no-op
      }

      const tune = getGamePayout(gameId);
      const baseGems = gemsFromScore(score, tune.scoreToGems);
      const baseXp = xpFromSession(score, tune.baseXP);

      // Companion perks — a well-cared-for pet boosts gems and XP.
      const { fetchPetPerks } = await import("@/lib/pet-perks");
      const perks = await fetchPetPerks(user?.id, gameId);
      const grossGems = Math.floor(baseGems * perks.gemMultiplier);
      const xpAwarded = Math.floor(baseXp * perks.xpMultiplier);
      const bonusXp = xpAwarded - baseXp;

      // Guest path — no DB write, but still return computed values for receipt
      if (!user?.id) {
        let previousPersonalBest: number | null = null;
        try {
          const key = `gamezoo_guest_best_${gameId}`;
          const old = localStorage.getItem(key);
          previousPersonalBest = old === null ? null : Number(old);
          localStorage.setItem(key, String(Math.max(score, previousPersonalBest ?? score)));
        } catch { /* private browsing */ }
        const guestDna = await creditPlayDna(undefined, isWin === true || (score > 0 && (previousPersonalBest === null || score > previousPersonalBest)));
        return {
          dnaGain: guestDna.gain, dnaAfter: guestDna.after,
          gameId, saved: false, previousPersonalBest,
          rawScore: score,
          gemsAwarded: 0,
          xpAwarded,
          capNotice: null,
          normalizedScore: score,
          petBonus: null,
        };
      }

      const bonusGems = Math.max(0, grossGems - baseGems);

      // 2. Cap enforcement (per-game + total)
      const { totalGems, perGameGems } = await getTodaysGemTotals(user.id);
      const usedThisGame = perGameGems[gameId] ?? 0;
      const remainingThisGame = Math.max(0, DAILY_GEM_CAP_PER_GAME - usedThisGame);
      const remainingTotal = Math.max(0, DAILY_GEM_CAP_TOTAL - totalGems);
      const allowedGems = Math.min(grossGems, remainingThisGame, remainingTotal);

      let capNotice: string | null = null;
      if (allowedGems < grossGems) {
        capNotice =
          remainingTotal === 0
            ? CAP_HIT_MESSAGES.total
            : CAP_HIT_MESSAGES.per_game;
      }

      // 3. Write the RAW score. The DB trigger now reads gems_awarded
      // straight from metadata, so we no longer normalize the score.
      // This restores accurate points/level math.
      // Capture the old record BEFORE inserting this run, never compare against itself.
      const { data: previousSessions, error: bestError } = await supabase.from('game_sessions')
        .select('score').eq('user_id', user.id).eq('game_id', gameId)
        .order('score', { ascending: false }).limit(1);
      const previousPersonalBest = bestError ? null : previousSessions?.[0]?.score ?? null;
      const derivedWin = await computeDerivedWin(user.id, gameId, score, isWin);

      const enrichedMetadata: Record<string, Json> = {
        ...(metadata ?? {}),
        raw_score: score,
        gems_awarded: allowedGems,
        cap_notice: capNotice ?? null,
        pet_bonus_gems: bonusGems,
        pet_bonus_xp: bonusXp,
        pet_perks: perks.labels,
      };

      const { data: savedSession, error } = await supabase.from("game_sessions").insert([
        {
          user_id: user.id,
          game_id: gameId,
          score: score, // RAW score now, not normalized
          is_win: derivedWin,
          duration_seconds: durationSeconds ?? 0,
          metadata: enrichedMetadata,
          device_type: deviceType ?? null,
        } as any,
      ]).select("id").single();

      if (error) {
        console.error("Failed to save game session:", error.message);
        return {
          gameId, saved: false, previousPersonalBest,
          rawScore: score,
          gemsAwarded: 0,
          xpAwarded,
          capNotice: null,
          normalizedScore: 0,
          petBonus: null,
        };
      }

      let hatchCompleted = false;
      let hatchError: string | undefined;
      if (metadata?.hatch_trial_id && savedSession?.id) {
        const { data, error: trialError } = await supabase.rpc('complete_hatch_trial', { _session_id: savedSession.id });
        const result = data as { completed?: boolean; error?: string } | null;
        hatchCompleted = result?.completed === true;
        hatchError = trialError?.message ?? result?.error;
        if (hatchCompleted) {
          window.dispatchEvent(new Event('gamezoo:pet-hatched'));
          queryClient.invalidateQueries({ queryKey: ['hatch-trial'] });
        }
      }

      // 4b. Companion XP bonus + subscriber points multiplier (Pro 2x, Ultra 5x).
      // The trigger only credits the raw score, so extras are added on top.
      const tier = (user as any).isSubscribed ? ((user as any).subscriptionTier ?? "free") : "free";
      const tierMult = tier === "ultra" ? 5 : tier === "pro" ? 2 : 1;
      const tierBonus = Math.max(0, Math.floor(score) * (tierMult - 1));
      const extraPoints = bonusXp + tierBonus;
      if (extraPoints > 0) {
        try {
          const { data: p } = await supabase
            .from("profiles")
            .select("points")
            .eq("user_id", user.id)
            .maybeSingle();
          if (p) {
            await supabase
              .from("profiles")
              .update({ points: (p.points ?? 0) + extraPoints })
              .eq("user_id", user.id);
          }
        } catch {/* no-op */}
      }

      // 4c. Rule 1: wins and new personal bests feed Dragon DNA.
      const dna = await creditPlayDna(user.id, derivedWin || (score > 0 && (previousPersonalBest === null || score > previousPersonalBest)));

      // 5. Refresh profile to pick up trigger-updated points/streak/level
      await refreshProfile();

      // 5b. Emit quest events for any in-flight quest tracker.
      try {
        const { emitQuestComplete } = await import("@/hooks/use-quest-tracker");
        emitQuestComplete("rung0_play_one");
        if (derivedWin) emitQuestComplete("rung2_first_win", `+${allowedGems} 💎`);
      } catch {/* no-op */}

      // 5c. Pay out the pet's daily craving if this was the craved game.
      try {
        const { completePetBountyIfMatch } = await import("@/lib/pet-bounties");
        await completePetBountyIfMatch(gameId, user.id);
      } catch {/* no-op */}

      // 5d. Pay out the scavenge clue mission if this run hit its target.
      try {
        const { completeClueIfMatch } = await import("@/lib/pet-scavenge");
        await completeClueIfMatch(gameId, score, user.id);
      } catch {/* no-op */}

      // 6. Soft-invalidate queries
      queryClient.invalidateQueries({ queryKey: ["popular-games"] });
      queryClient.invalidateQueries({ queryKey: ["recently-played", user.id] });
      queryClient.invalidateQueries({ queryKey: ["game-stats", gameId] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard", gameId] });
      queryClient.invalidateQueries({ queryKey: ["quest-state", user.id] });

      return {
        gameId, saved: true, previousPersonalBest,
        dnaGain: dna.gain, dnaAfter: dna.after,
        rawScore: score,
        hatchCompleted,
        hatchError,
        gemsAwarded: allowedGems,
        xpAwarded,
        capNotice,
        normalizedScore: score,
        petBonus:
          perks.hasPet && (bonusGems > 0 || bonusXp > 0)
            ? {
                petName: perks.petName,
                bonusGems: Math.min(bonusGems, allowedGems),
                bonusXp,
                labels: perks.labels,
              }
            : null,
      };
    },
    [user?.id, queryClient, refreshProfile],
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
