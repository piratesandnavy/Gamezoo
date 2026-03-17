import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { defaultSpeciesForRarity } from './species-config';

export type PetStage = 'dormant' | 'awake' | 'playful' | 'bonded';
export type DominantMood = 'dark' | 'sharp' | 'fast' | 'soft' | 'fierce' | 'chaotic' | null;

// Depletion rates in % per hour
const DEPLETION_RATES = {
  nourishment: 100 / 8,   // 8 hours to deplete
  cleanliness: 100 / 24,  // 24 hours to deplete
  happiness: 100 / 4,     // 4 hours to deplete (play)
  rest: 0,                // special: night window
};

// Recovery amounts per interaction
const RECOVERY_AMOUNTS = {
  nourishment: 40,
  cleanliness: 35,
  happiness: 45,
  rest: 50,
};

export interface HomePetState {
  id: string;
  name: string | null;
  species: string;
  emoji: string;
  rarity: string;
  namingComplete: boolean;
  nourishmentValue: number;
  happinessValue: number;
  cleanlinessValue: number;
  restValue: number;
  currentStreak: number;
  bestStreak: number;
  roomItems: string[];
  createdAt: string;
  // New fields
  stage: PetStage;
  dominantMood: DominantMood;
  mutationTraits: Record<string, any>;
  gamesPlayedCount: number;
  hibernationStart: string | null;
  allStatsInteracted: Record<string, boolean>;
  // Timestamps for client-side decay
  nourishmentUpdatedAt: string;
  happinessUpdatedAt: string;
  cleanlinessUpdatedAt: string;
  restUpdatedAt: string;
  lastVisit: string | null;
}

// Genre → mood mapping
const GENRE_MOOD_MAP: Record<string, DominantMood> = {
  'Horror': 'dark', 'Thriller': 'dark', 'Survival Horror': 'dark',
  'Puzzle': 'sharp', 'Strategy': 'sharp', 'Sudoku': 'sharp', 'Logic': 'sharp', 'Word': 'sharp', 'Board': 'sharp',
  'Racing': 'fast', 'Reflex': 'fast', 'Runner': 'fast', 'Action': 'fast', 'Arcade': 'fast', 'Platformer': 'fast',
  'Casual': 'soft', 'Idle': 'soft', 'Simulation': 'soft', 'Card': 'soft', 'Creative': 'soft',
  'Fighting': 'fierce', 'Competitive': 'fierce', 'Shooter': 'fierce', 'Battle': 'fierce',
};

function calculateMood(genres: string[]): DominantMood {
  const counts: Record<string, number> = {};
  for (const genre of genres) {
    const mood = GENRE_MOOD_MAP[genre] ?? null;
    if (mood) counts[mood] = (counts[mood] || 0) + 1;
  }
  const entries = Object.entries(counts);
  if (entries.length === 0) return 'chaotic';
  entries.sort(([, a], [, b]) => b - a);
  // If top two are tied, it's chaotic
  if (entries.length >= 2 && entries[0][1] === entries[1][1]) return 'chaotic';
  return entries[0][0] as DominantMood;
}

function calculateDecayedStat(
  storedValue: number,
  updatedAt: string,
  ratePerHour: number,
): number {
  if (ratePerHour === 0) return storedValue;
  const elapsed = (Date.now() - new Date(updatedAt).getTime()) / (1000 * 60 * 60);
  return Math.max(0, Math.min(100, storedValue - elapsed * ratePerHour));
}

function isNightWindow(): boolean {
  const h = new Date().getHours();
  return h >= 22 || h < 6;
}

function calculateRestStat(storedValue: number, updatedAt: string): number {
  // Rest depletes if user misses night window (10pm-6am), auto-recovers by morning
  const now = new Date();
  const h = now.getHours();
  if (h >= 6 && h < 22) {
    // Daytime: rest should be at stored value or recovered
    return Math.min(100, storedValue);
  }
  // Night window: decay slowly if not interacted
  const elapsed = (Date.now() - new Date(updatedAt).getTime()) / (1000 * 60 * 60);
  return Math.max(0, storedValue - elapsed * (100 / 8));
}

export function useHomePet() {
  const { user, isAuthenticated } = useAuth();
  const [pet, setPet] = useState<HomePetState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeItemAnim, setActiveItemAnim] = useState<string | null>(null);

  const loadPet = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    try {
      const { data, error: err } = await supabase
        .from('home_pets')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (err) throw err;

      if (data) {
        // Check hibernation: if last_visit > 5 days ago
        const lastVisit = data.last_visit ? new Date(data.last_visit) : null;
        const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
        const isHibernating = lastVisit && lastVisit < fiveDaysAgo && !data.hibernation_start;

        if (isHibernating) {
          // Set hibernation start
          await supabase.from('home_pets').update({
            hibernation_start: lastVisit!.toISOString(),
            last_visit: new Date().toISOString(),
          }).eq('id', data.id);
        } else {
          // Update last visit
          await supabase.from('home_pets').update({
            last_visit: new Date().toISOString(),
            hibernation_start: null,
          }).eq('id', data.id);
        }

        // Calculate current stats using client-side decay
        const nourishment = calculateDecayedStat(
          Number(data.nourishment_value ?? 100),
          data.nourishment_updated_at ?? new Date().toISOString(),
          DEPLETION_RATES.nourishment,
        );
        const happiness = calculateDecayedStat(
          Number(data.happiness_value ?? 100),
          data.happiness_updated_at ?? new Date().toISOString(),
          DEPLETION_RATES.happiness,
        );
        const cleanliness = calculateDecayedStat(
          Number(data.cleanliness_value ?? 100),
          data.cleanliness_updated_at ?? new Date().toISOString(),
          DEPLETION_RATES.cleanliness,
        );
        const rest = calculateRestStat(
          Number(data.rest_value ?? 100),
          data.rest_updated_at ?? new Date().toISOString(),
        );

        setPet({
          id: data.id,
          name: data.name,
          species: data.species,
          emoji: data.emoji,
          rarity: data.rarity,
          namingComplete: data.naming_complete ?? false,
          nourishmentValue: nourishment,
          happinessValue: happiness,
          cleanlinessValue: cleanliness,
          restValue: rest,
          currentStreak: data.current_streak ?? 0,
          bestStreak: data.best_streak ?? 0,
          roomItems: data.room_items ?? [],
          createdAt: data.created_at ?? new Date().toISOString(),
          stage: (data as any).stage ?? 'dormant',
          dominantMood: (data as any).dominant_mood ?? null,
          mutationTraits: (data as any).mutation_traits ?? {},
          gamesPlayedCount: (data as any).games_played_count ?? 0,
          hibernationStart: (data as any).hibernation_start ?? null,
          allStatsInteracted: (data as any).all_stats_interacted ?? {},
          nourishmentUpdatedAt: data.nourishment_updated_at ?? new Date().toISOString(),
          happinessUpdatedAt: data.happiness_updated_at ?? new Date().toISOString(),
          cleanlinessUpdatedAt: data.cleanliness_updated_at ?? new Date().toISOString(),
          restUpdatedAt: data.rest_updated_at ?? new Date().toISOString(),
          lastVisit: data.last_visit,
        });
      } else {
        // No pet yet — create one from the user's collectible
        const { getSpeciesConfig } = await import('./species-config');

        // Try to derive species from user's collectible
        let species = defaultSpeciesForRarity('common');
        let rarity = 'common';
        let collectibleId: string | null = null;
        const { data: col } = await supabase
          .from('collectibles')
          .select('id, game_id, rarity')
          .eq('user_id', user.id)
          .order('earned_at', { ascending: true })
          .limit(1)
          .maybeSingle();

        if (col) {
          // Extract animal name from game_id like "welcome-gift-dog" -> "dog"
          const parts = col.game_id.split('-');
          const animalName = parts[parts.length - 1];
          const testConfig = getSpeciesConfig(animalName);
          // Only use if it's a real species (not the cat fallback for unknown)
          if (testConfig.id === animalName) {
            species = animalName;
          }
          rarity = col.rarity || 'common';
          collectibleId = col.id;
        }

        const config = getSpeciesConfig(species);

        const { data: newPet, error: insertErr } = await supabase
          .from('home_pets')
          .insert({
            user_id: user.id,
            species,
            emoji: config.emoji,
            rarity,
            collectible_id: collectibleId,
            naming_complete: false,
          })
          .select()
          .single();

        if (insertErr) throw insertErr;

        setPet({
          id: newPet.id,
          name: null,
          species: newPet.species,
          emoji: newPet.emoji,
          rarity: newPet.rarity,
          namingComplete: false,
          nourishmentValue: 100,
          happinessValue: 100,
          cleanlinessValue: 100,
          restValue: 100,
          currentStreak: 0,
          bestStreak: 0,
          roomItems: [],
          createdAt: newPet.created_at ?? new Date().toISOString(),
          stage: 'dormant',
          dominantMood: null,
          mutationTraits: {},
          gamesPlayedCount: 0,
          hibernationStart: null,
          allStatsInteracted: {},
          nourishmentUpdatedAt: new Date().toISOString(),
          happinessUpdatedAt: new Date().toISOString(),
          cleanlinessUpdatedAt: new Date().toISOString(),
          restUpdatedAt: new Date().toISOString(),
          lastVisit: new Date().toISOString(),
        });
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { loadPet(); }, [loadPet]);

  // Client-side stat decay ticker (updates UI every 30s)
  useEffect(() => {
    if (!pet || pet.stage === 'dormant') return;
    const interval = setInterval(() => {
      setPet(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          nourishmentValue: calculateDecayedStat(prev.nourishmentValue, prev.nourishmentUpdatedAt, DEPLETION_RATES.nourishment),
          happinessValue: calculateDecayedStat(prev.happinessValue, prev.happinessUpdatedAt, DEPLETION_RATES.happiness),
          cleanlinessValue: calculateDecayedStat(prev.cleanlinessValue, prev.cleanlinessUpdatedAt, DEPLETION_RATES.cleanliness),
          restValue: calculateRestStat(prev.restValue, prev.restUpdatedAt),
        };
      });
    }, 30000);
    return () => clearInterval(interval);
  }, [pet?.stage]);

  const namePet = useCallback(async (name: string) => {
    if (!pet) return;
    const { error: err } = await supabase
      .from('home_pets')
      .update({ name, naming_complete: true })
      .eq('id', pet.id);
    if (!err) {
      setPet(prev => prev ? { ...prev, name, namingComplete: true } : null);
    }
  }, [pet]);

  // Interact with a stat (feed, bathe, play, rest)
  const interactStat = useCallback(async (statKey: 'nourishment' | 'cleanliness' | 'happiness' | 'rest') => {
    if (!pet || pet.stage === 'dormant') return;

    // Haptic
    navigator.vibrate?.(50);

    // Trigger item animation
    const animMap: Record<string, string> = {
      nourishment: 'food',
      cleanliness: 'bath',
      happiness: 'play',
      rest: 'sleep',
    };
    setActiveItemAnim(animMap[statKey]);
    setTimeout(() => setActiveItemAnim(null), 3000);

    const now = new Date().toISOString();
    const currentVal = pet[`${statKey}Value` as keyof HomePetState] as number;
    const newVal = Math.min(100, currentVal + RECOVERY_AMOUNTS[statKey]);

    // Track which stats have been interacted with
    const newInteracted = { ...pet.allStatsInteracted, [statKey]: true };

    // Check stage progression
    let newStage = pet.stage;
    if (pet.stage === 'awake') {
      const allFour = ['nourishment', 'cleanliness', 'happiness', 'rest'].every(k => newInteracted[k]);
      if (allFour) newStage = 'playful';
    }

    // DB column mapping
    const colMap: Record<string, string> = {
      nourishment: 'nourishment_value',
      cleanliness: 'cleanliness_value',
      happiness: 'happiness_value',
      rest: 'rest_value',
    };
    const updatedAtCol = `${statKey === 'nourishment' ? 'nourishment' : statKey === 'cleanliness' ? 'cleanliness' : statKey === 'happiness' ? 'happiness' : 'rest'}_updated_at`;

    const updatePayload: Record<string, any> = {
      [colMap[statKey]]: newVal,
      [updatedAtCol]: now,
      all_stats_interacted: newInteracted,
    };
    if (newStage !== pet.stage) {
      updatePayload.stage = newStage;
    }

    await supabase.from('home_pets').update(updatePayload).eq('id', pet.id);

    setPet(prev => prev ? {
      ...prev,
      [`${statKey}Value`]: newVal,
      [`${statKey}UpdatedAt`]: now,
      allStatsInteracted: newInteracted,
      stage: newStage,
    } as HomePetState : null);

    return newStage !== pet.stage ? newStage : null;
  }, [pet]);

  // Check awakening after games played
  const checkAwakening = useCallback(async () => {
    if (!pet || pet.stage !== 'dormant') return null;

    // Count user's game sessions
    const { count } = await supabase
      .from('game_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user!.id);

    const totalGames = count ?? 0;
    if (totalGames < 3) return null;

    // Get last 3 game genres
    const { data: sessions } = await supabase
      .from('game_sessions')
      .select('game_id')
      .eq('user_id', user!.id)
      .order('played_at', { ascending: false })
      .limit(3);

    if (!sessions || sessions.length < 3) return null;

    // Import games data to map game_id → genre
    const { GAMES } = await import('@/lib/games-data');
    const genres = sessions
      .map(s => GAMES.find(g => g.id === s.game_id)?.genre)
      .filter(Boolean) as string[];

    const mood = calculateMood(genres);

    // Update pet to awake
    await supabase.from('home_pets').update({
      stage: 'awake',
      dominant_mood: mood,
      games_played_count: totalGames,
    }).eq('id', pet.id);

    setPet(prev => prev ? {
      ...prev,
      stage: 'awake' as PetStage,
      dominantMood: mood,
      gamesPlayedCount: totalGames,
    } : null);

    return 'awake' as PetStage;
  }, [pet, user]);

  // Wake from hibernation
  const wakeFromHibernation = useCallback(async () => {
    if (!pet || !pet.hibernationStart) return;

    await supabase.from('home_pets').update({
      hibernation_start: null,
      nourishment_value: 50,
      happiness_value: 50,
      cleanliness_value: 50,
      rest_value: 50,
      nourishment_updated_at: new Date().toISOString(),
      happiness_updated_at: new Date().toISOString(),
      cleanliness_updated_at: new Date().toISOString(),
      rest_updated_at: new Date().toISOString(),
    }).eq('id', pet.id);

    setPet(prev => prev ? {
      ...prev,
      hibernationStart: null,
      nourishmentValue: 50,
      happinessValue: 50,
      cleanlinessValue: 50,
      restValue: 50,
    } : null);
  }, [pet]);

  // --- Rare mood events ---
  const [currentRareMood, setCurrentRareMood] = useState<string | null>(null);

  const checkRareMood = useCallback(async () => {
    if (!pet || !user) return;
    const { data } = await supabase
      .from('home_pets')
      .select('next_rare_mood, rare_mood_log')
      .eq('id', pet.id)
      .single();
    if (!data) return;

    const now = new Date();

    // If no next_rare_mood scheduled, schedule one 7-12 days out
    if (!data.next_rare_mood) {
      const daysOut = 7 + Math.random() * 5;
      const nextDate = new Date(now.getTime() + daysOut * 24 * 60 * 60 * 1000);
      await supabase.from('home_pets').update({
        next_rare_mood: nextDate.toISOString(),
      }).eq('id', pet.id);
      return;
    }

    const scheduledTime = new Date(data.next_rare_mood);
    if (now < scheduledTime) return; // not yet

    // Trigger rare mood!
    const { RARE_MOODS } = await import('./mood-config');
    const rareMood = RARE_MOODS[Math.floor(Math.random() * RARE_MOODS.length)];

    // Schedule next one
    const daysOut = 7 + Math.random() * 5;
    const nextDate = new Date(now.getTime() + daysOut * 24 * 60 * 60 * 1000);
    const newLog = [...(data.rare_mood_log || []), now.toISOString()];

    await supabase.from('home_pets').update({
      next_rare_mood: nextDate.toISOString(),
      rare_mood_log: newLog,
    }).eq('id', pet.id);

    setCurrentRareMood(rareMood);
  }, [pet, user]);

  // Check rare mood on mount (after pet loads)
  useEffect(() => {
    if (pet && pet.stage !== 'dormant') {
      checkRareMood();
    }
  }, [pet?.id, pet?.stage]);

  const dismissRareMood = useCallback(() => setCurrentRareMood(null), []);

  return {
    pet,
    loading,
    error,
    namePet,
    interactStat,
    checkAwakening,
    wakeFromHibernation,
    activeItemAnim,
    isAuthenticated,
    currentRareMood,
    dismissRareMood,
  };
}
