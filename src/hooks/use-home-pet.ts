import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";

export type NeedKey = "nourishment" | "happiness" | "cleanliness" | "rest";
export type CareAction = "feed" | "play" | "bathe" | "rest";
export type MoodState = "thriving" | "happy" | "wistful" | "wanting" | "withdrawn" | "collectible";

const DEPLETION_HOURS: Record<NeedKey, number> = {
  nourishment: 10,
  happiness: 14,
  cleanliness: 20,
  rest: 18,
};

const ACTION_TO_NEED: Record<CareAction, NeedKey> = {
  feed: "nourishment",
  play: "happiness",
  bathe: "cleanliness",
  rest: "rest",
};

const MAX_ACTIONS_PER_PERIOD = 3;
const RESTORE_AMOUNT = 30;

export interface PetNeeds {
  nourishment: number;
  happiness: number;
  cleanliness: number;
  rest: number;
}

export interface HomePetData {
  id: string;
  name: string | null;
  species: string;
  emoji: string;
  rarity: string;
  naming_complete: boolean;
  needs: PetNeeds;
  feed_today: number;
  play_today: number;
  bathe_today: number;
  rest_today: number;
  feed_lifetime: number;
  play_lifetime: number;
  bathe_lifetime: number;
  rest_lifetime: number;
  current_streak: number;
  best_streak: number;
}

function calcDepletedValue(
  storedValue: number,
  lastUpdated: string,
  needKey: NeedKey
): number {
  const elapsed = (Date.now() - new Date(lastUpdated).getTime()) / 1000 / 3600;
  const depletion = elapsed * (100 / DEPLETION_HOURS[needKey]);
  return Math.max(0, Math.min(100, storedValue - depletion));
}

function getMood(needs: PetNeeds): MoodState {
  const vals = Object.values(needs);
  const min = Math.min(...vals);
  if (vals.every((v) => v > 80)) return "thriving";
  if (min < 10) return "withdrawn";
  if (min < 25) return "wanting";
  if (min < 40) return "wistful";
  return "happy";
}

export function useHomePet() {
  const { user } = useAuth();
  const [pet, setPet] = useState<HomePetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [mood, setMood] = useState<MoodState>("happy");
  const [interacting, setInteracting] = useState<CareAction | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rawRef = useRef<any>(null);

  const recalcNeeds = useCallback(() => {
    const raw = rawRef.current;
    if (!raw) return null;
    const needs: PetNeeds = {
      nourishment: calcDepletedValue(Number(raw.nourishment_value), raw.nourishment_updated_at, "nourishment"),
      happiness: calcDepletedValue(Number(raw.happiness_value), raw.happiness_updated_at, "happiness"),
      cleanliness: calcDepletedValue(Number(raw.cleanliness_value), raw.cleanliness_updated_at, "cleanliness"),
      rest: calcDepletedValue(Number(raw.rest_value), raw.rest_updated_at, "rest"),
    };
    return needs;
  }, []);

  const refreshPet = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    const { data } = await supabase
      .from("home_pets")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();
    
    if (!data) { setLoading(false); setPet(null); return; }

    // Reset daily counters if needed
    const today = new Date().toISOString().slice(0, 10);
    if (data.interaction_day_reset !== today) {
      await supabase.from("home_pets").update({
        feed_today: 0, play_today: 0, bathe_today: 0, rest_today: 0,
        interaction_day_reset: today,
      }).eq("id", data.id);
      data.feed_today = 0;
      data.play_today = 0;
      data.bathe_today = 0;
      data.rest_today = 0;
    }

    // Streak calculation
    const lastVisit = data.last_visit ? new Date(data.last_visit) : null;
    const now = new Date();
    const todayStr = now.toDateString();
    const yesterdayStr = new Date(now.getTime() - 86400000).toDateString();
    let streak = data.current_streak ?? 0;
    let best = data.best_streak ?? 0;

    if (!lastVisit || lastVisit.toDateString() !== todayStr) {
      if (lastVisit && lastVisit.toDateString() === yesterdayStr) {
        streak += 1;
      } else if (!lastVisit || lastVisit.toDateString() !== todayStr) {
        streak = 1;
      }
      best = Math.max(streak, best);
      await supabase.from("home_pets").update({
        current_streak: streak,
        best_streak: best,
        last_visit: now.toISOString(),
      }).eq("id", data.id);
      data.current_streak = streak;
      data.best_streak = best;
    }

    rawRef.current = data;
    const needs = recalcNeeds()!;
    setPet({
      id: data.id,
      name: data.name,
      species: data.species,
      emoji: data.emoji,
      rarity: data.rarity,
      naming_complete: data.naming_complete ?? false,
      needs,
      feed_today: data.feed_today ?? 0,
      play_today: data.play_today ?? 0,
      bathe_today: data.bathe_today ?? 0,
      rest_today: data.rest_today ?? 0,
      feed_lifetime: data.feed_lifetime ?? 0,
      play_lifetime: data.play_lifetime ?? 0,
      bathe_lifetime: data.bathe_lifetime ?? 0,
      rest_lifetime: data.rest_lifetime ?? 0,
      current_streak: streak,
      best_streak: best,
    });
    setMood(getMood(needs));
    setLoading(false);
  }, [user, recalcNeeds]);

  // Tick every 60s to recalc
  useEffect(() => {
    refreshPet();
    intervalRef.current = setInterval(() => {
      if (!rawRef.current) return;
      const needs = recalcNeeds();
      if (!needs) return;
      setPet((prev) => prev ? { ...prev, needs } : null);
      setMood(getMood(needs));
    }, 60000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [refreshPet, recalcNeeds]);

  const createPet = useCallback(async (species: string, emoji: string, rarity: string, collectibleId?: string) => {
    if (!user) return;
    const { data } = await supabase.from("home_pets").insert({
      user_id: user.id,
      species,
      emoji,
      rarity,
      collectible_id: collectibleId ?? null,
    }).select().single();
    if (data) {
      rawRef.current = data;
      await refreshPet();
    }
  }, [user, refreshPet]);

  const namePet = useCallback(async (name: string) => {
    if (!pet) return;
    await supabase.from("home_pets").update({
      name, naming_complete: true,
    }).eq("id", pet.id);
    rawRef.current = { ...rawRef.current, name, naming_complete: true };
    setPet((prev) => prev ? { ...prev, name, naming_complete: true } : null);
  }, [pet]);

  const canDoAction = useCallback((action: CareAction): boolean => {
    if (!pet) return false;
    const todayCount = pet[`${action}_today` as keyof HomePetData] as number;
    return todayCount < MAX_ACTIONS_PER_PERIOD;
  }, [pet]);

  const doAction = useCallback(async (action: CareAction) => {
    if (!pet || !canDoAction(action) || interacting) return;
    setInteracting(action);

    const need = ACTION_TO_NEED[action];
    const raw = rawRef.current;
    const currentVal = calcDepletedValue(
      Number(raw[`${need}_value`]),
      raw[`${need}_updated_at`],
      need
    );
    const newVal = Math.min(100, currentVal + RESTORE_AMOUNT);
    const now = new Date().toISOString();
    const todayKey = `${action}_today`;
    const lifetimeKey = `${action}_lifetime`;

    const update: Record<string, any> = {
      [`${need}_value`]: newVal,
      [`${need}_updated_at`]: now,
      [todayKey]: (raw[todayKey] ?? 0) + 1,
      [lifetimeKey]: (raw[lifetimeKey] ?? 0) + 1,
    };

    // Rest also slightly boosts happiness
    if (action === "rest") {
      const hapCurrent = calcDepletedValue(Number(raw.happiness_value), raw.happiness_updated_at, "happiness");
      update.happiness_value = Math.min(100, hapCurrent + 10);
      update.happiness_updated_at = now;
    }

    await supabase.from("home_pets").update(update).eq("id", pet.id);
    rawRef.current = { ...rawRef.current, ...update };

    const needs = recalcNeeds()!;
    setPet((prev) => prev ? {
      ...prev,
      needs,
      [todayKey]: (prev[todayKey as keyof HomePetData] as number) + 1,
    } : null);
    setMood(getMood(needs));

    // The 1.5s quiet pause is handled by the animation component
    // Clear interacting after animation completes (caller manages timing)
  }, [pet, canDoAction, interacting, recalcNeeds]);

  const clearInteracting = useCallback(() => setInteracting(null), []);

  return {
    pet, loading, mood, interacting,
    createPet, namePet, doAction, canDoAction, clearInteracting, refreshPet,
  };
}
