import { stageDecayFactor } from '@/lib/pet-stage-perks';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { defaultSpeciesForRarity } from './species-config';

export type PetStage = 'dormant' | 'awake' | 'playful' | 'bonded';
export type DominantMood = 'dark' | 'sharp' | 'fast' | 'soft' | 'fierce' | 'chaotic' | null;
export type NeglectTier = 'none' | 'warning' | 'investigation' | 'seizure';

// Depletion rates in % per hour
// Gentle decay: pets stay expressive without turning care into a constant chore.
const DEPLETION_RATES = {
  nourishment: 100 / 48,
  cleanliness: 100 / 60,
  happiness: 100 / 40,
  rest: 0,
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
  lastCareDay: string | null;
  roomItems: string[];
  createdAt: string;
  stage: PetStage;
  dominantMood: DominantMood;
  mutationTraits: Record<string, any>;
  duelRating: number;
  gamesPlayedCount: number;
  hibernationStart: string | null;
  allStatsInteracted: Record<string, boolean>;
  nourishmentUpdatedAt: string;
  happinessUpdatedAt: string;
  cleanlinessUpdatedAt: string;
  restUpdatedAt: string;
  lastVisit: string | null;
  // Animal welfare fields
  neglectStrikes: number;
  seizedAt: string | null;
  seizureFine: number;
  communityServiceRemaining: number;
  donatedAt: string | null;
  seizedReason: string | null;
  serviceTotal: number;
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
  if (entries.length >= 2 && entries[0][1] === entries[1][1]) return 'chaotic';
  return entries[0][0] as DominantMood;
}

function calculateDecayedStat(
  storedValue: number,
  updatedAt: string,
  ratePerHour: number,
): number {
  if (ratePerHour === 0) return storedValue;
  const updatedMs = new Date(updatedAt).getTime();
  if (!Number.isFinite(updatedMs) || !Number.isFinite(storedValue)) {
    return Math.max(0, Math.min(100, Number.isFinite(storedValue) ? storedValue : 0));
  }
  const elapsed = (Date.now() - updatedMs) / (1000 * 60 * 60);
  return Math.max(0, Math.min(100, storedValue - elapsed * ratePerHour));
}

function isNightWindow(): boolean {
  const h = new Date().getHours();
  return h >= 22 || h < 6;
}

function calculateRestStat(storedValue: number, updatedAt: string, factor = 1): number {
  const start = new Date(updatedAt);
  const end = new Date();
  if (!Number.isFinite(start.getTime()) || start >= end) return Math.min(100, storedValue);

  let nightHours = 0;
  const cursor = new Date(start);
  cursor.setMinutes(0, 0, 0);
  while (cursor < end) {
    const next = new Date(Math.min(cursor.getTime() + 60 * 60 * 1000, end.getTime()));
    const midpoint = new Date((Math.max(cursor.getTime(), start.getTime()) + next.getTime()) / 2);
    if (midpoint.getHours() >= 22 || midpoint.getHours() < 6) {
      nightHours += (next.getTime() - Math.max(cursor.getTime(), start.getTime())) / (1000 * 60 * 60);
    }
    cursor.setTime(next.getTime());
  }
  return Math.max(0, storedValue - nightHours * (100 / 25) * factor);
}

function getNeglectTier(stats: { nourishment: number; happiness: number; cleanliness: number; rest: number }, strikes: number): NeglectTier {
  const vals = [stats.nourishment, stats.happiness, stats.cleanliness, stats.rest];
  const minStat = Math.min(...vals);
  // Seizure only after 3 separate strike days — never from one long absence.
  if (strikes >= 3) return 'seizure';
  if (minStat < 10) return 'investigation';
  if (minStat < 15) return 'warning';
  return 'none';
}

function calculateFine(petStrikes: number): number {
  if (petStrikes <= 1) return 50;
  if (petStrikes === 2) return 200;
  if (petStrikes === 3) return 500;
  return 1000;
}

function calculateServiceGames(petStrikes: number): number {
  if (petStrikes <= 1) return 1;
  if (petStrikes === 2) return 3;
  if (petStrikes === 3) return 5;
  return 10;
}

export interface PetSummary {
  id: string;
  name: string | null;
  species: string;
  emoji: string;
  rarity: string;
  isActive: boolean;
  seizedAt: string | null;
  donatedAt: string | null;
  awakenedAt: string;
  bondLevel: number;
  seizureFine: number;
  serviceTotal: number;
  communityServiceRemaining: number;
  /** Source collectible card this pet was born from (immutable, one-pet-per-card). */
  collectibleId: string | null;
}

export interface MoodLogEntry { mood: string; at: string }

export function useHomePet() {
  const { user, isAuthenticated } = useAuth();
  const [pet, setPet] = useState<HomePetState | null>(null);
  const [allPets, setAllPets] = useState<PetSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeItemAnim, setActiveItemAnim] = useState<string | null>(null);
  const [neglectTier, setNeglectTier] = useState<NeglectTier>('none');
  const [showSeizureCutscene, setShowSeizureCutscene] = useState(false);
  const [postcards, setPostcards] = useState<{ id: string; message: string; residentName: string; residentEmoji: string; residentSpecies: string; residentRarity: string }[]>([]);
  const [unreadPostcardCount, setUnreadPostcardCount] = useState(0);

  const loadAllPets = useCallback(async () => {
    if (!user) return;
    const { data: rows } = await supabase
      .from('home_pets')
      .select('id, name, species, emoji, rarity, is_active, seized_at, donated_at, awakened_at, bond_level, seizure_fine, service_total, community_service_remaining, collectible_id')
      .eq('user_id', user.id)
      .order('awakened_at', { ascending: true });
    if (rows) {
      setAllPets(rows.map((r: any) => ({
        id: r.id,
        name: r.name,
        species: r.species,
        emoji: r.emoji,
        rarity: r.rarity,
        isActive: r.is_active ?? false,
        seizedAt: r.seized_at,
        donatedAt: r.donated_at,
        awakenedAt: r.awakened_at,
        bondLevel: r.bond_level ?? 1,
        seizureFine: r.seizure_fine ?? 200,
        serviceTotal: r.service_total ?? 1,
        communityServiceRemaining: r.community_service_remaining ?? 0,
        collectibleId: r.collectible_id ?? null,
      })));
    }
  }, [user]);

  const loadPet = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    try {
      // Fetch the user's currently active pet (multi-pet aware)
      const { data, error: err } = await supabase
        .from('home_pets')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .maybeSingle();

      if (err) throw err;

      if (data) {
        // Check if pet is seized or donated — skip decay
        if (data.seized_at || data.donated_at) {
          setPet(mapPetData(data));
          setLoading(false);
          // Load postcards for seized/donated pets
          await loadPostcards();
          return;
        }

        // Check hibernation
        const lastVisit = data.last_visit ? new Date(data.last_visit) : null;
        const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
        const isHibernating = lastVisit && lastVisit < fiveDaysAgo && !data.hibernation_start;

        if (isHibernating) {
          await supabase.from('home_pets').update({
            hibernation_start: lastVisit!.toISOString(),
            last_visit: new Date().toISOString(),
          }).eq('id', data.id);
        } else {
          await supabase.from('home_pets').update({
            last_visit: new Date().toISOString(),
            hibernation_start: null,
          }).eq('id', data.id);
        }

        // Calculate current stats using client-side decay
        const nourishment = calculateDecayedStat(
          Number(data.nourishment_value ?? 100),
          data.nourishment_updated_at ?? new Date().toISOString(),
          DEPLETION_RATES.nourishment * stageDecayFactor(data.stage),
        );
        const happiness = calculateDecayedStat(
          Number(data.happiness_value ?? 100),
          data.happiness_updated_at ?? new Date().toISOString(),
          DEPLETION_RATES.happiness * stageDecayFactor(data.stage),
        );
        const cleanliness = calculateDecayedStat(
          Number(data.cleanliness_value ?? 100),
          data.cleanliness_updated_at ?? new Date().toISOString(),
          DEPLETION_RATES.cleanliness * stageDecayFactor(data.stage),
        );
        const rest = calculateRestStat(
          Number(data.rest_value ?? 100),
          data.rest_updated_at ?? new Date().toISOString(),
          stageDecayFactor(data.stage),
        );

        // Check neglect
        const strikes = data.neglect_strikes ?? 0;
        const tier = getNeglectTier({ nourishment, happiness, cleanliness, rest }, strikes);
        setNeglectTier(tier);

        if (tier === 'seizure') {
          // Seize the pet!
          const { data: profile } = await supabase
            .from('profiles')
            .select('pet_strikes')
            .eq('user_id', user.id)
            .single();
          const petStrikes = (profile?.pet_strikes ?? 0) + 1;
          const fine = calculateFine(petStrikes);

          const serviceGames = calculateServiceGames(petStrikes);

          // Mark pet as seized AND inactive so a healthy sibling can take over
          await supabase.from('home_pets').update({
            seized_at: new Date().toISOString(),
            seized_reason: 'neglect',
            seizure_fine: fine,
            service_total: serviceGames,
            neglect_strikes: 0,
            is_active: false,
          }).eq('id', data.id);

          await supabase.from('profiles').update({
            pet_strikes: petStrikes,
          }).eq('user_id', user.id);

          // Add to zoo residents
          await supabase.from('zoo_residents').insert({
            original_owner_id: user.id,
            species: data.species,
            emoji: data.emoji,
            name: data.name,
            rarity: data.rarity,
            reason: 'seized',
          });

          setShowSeizureCutscene(true);

          // Try to auto-promote a healthy sibling so the widget keeps functioning
          const { data: nextHealthy } = await supabase
            .from('home_pets')
            .select('id')
            .eq('user_id', user.id)
            .neq('id', data.id)
            .is('seized_at', null)
            .is('donated_at', null)
            .order('awakened_at', { ascending: true })
            .limit(1)
            .maybeSingle();

          if (nextHealthy) {
            await supabase.from('home_pets').update({
              is_active: true,
              last_visit: new Date().toISOString(),
            }).eq('id', nextHealthy.id);

            const { data: promoted } = await supabase
              .from('home_pets')
              .select('*')
              .eq('id', nextHealthy.id)
              .single();
            if (promoted) setPet(mapPetData(promoted));
          } else {
            // Lone pet — fall back to the seized full-takeover redemption
            const { data: updatedPet } = await supabase
              .from('home_pets')
              .select('*')
              .eq('id', data.id)
              .single();
            if (updatedPet) setPet(mapPetData(updatedPet));
          }
        } else if (tier === 'investigation') {
          // At most one strike per calendar day
          const today = new Date().toISOString().slice(0, 10);
          const traits = (data.mutation_traits as Record<string, any> | null) ?? {};
          if (traits.lastStrikeDay !== today) {
            const newStrikes = strikes + 1;
            const nextTraits = { ...traits, lastStrikeDay: today };
            await supabase.from('home_pets').update({
              neglect_strikes: newStrikes,
              mutation_traits: nextTraits,
            }).eq('id', data.id);
            data.neglect_strikes = newStrikes;
            (data as any).mutation_traits = nextTraits;
          }
          setPet(mapPetData(data, { nourishment, happiness, cleanliness, rest }));
        } else {
          setPet(mapPetData(data, { nourishment, happiness, cleanliness, rest }));
        }
      } else {
        // No active pet: check if user has any inactive pets first
        const { data: anyPet } = await supabase
          .from('home_pets')
          .select('id')
          .eq('user_id', user.id)
          .limit(1)
          .maybeSingle();

        if (anyPet) {
          // Promote the first pet to active to satisfy the invariant
          await supabase
            .from('home_pets')
            .update({ is_active: true })
            .eq('id', anyPet.id);
          const { data: promoted } = await supabase
            .from('home_pets')
            .select('*')
            .eq('id', anyPet.id)
            .single();
          if (promoted) setPet(mapPetData(promoted));
        } else {
          const { ensurePetExists } = await import('./create-pet-helper');
          let created = await ensurePetExists(user.id);

          // No collectible yet? Wait briefly for the welcome gift to land
          // (race fix: prevents creating a random penguin before the bird arrives).
          if (!created) {
            for (let i = 0; i < 5 && !created; i++) {
              await new Promise(r => setTimeout(r, 1000));
              created = await ensurePetExists(user.id);
            }
          }

          if (!created) {
            // Still no collectible after 5s — leave pet null. UI will show
            // a friendly "hatching…" state and the next loadPet call will retry.
            setPet(null);
          } else {
            const { data: newPet, error: fetchErr } = await supabase
              .from('home_pets')
              .select('*')
              .eq('id', created.id)
              .single();

            if (fetchErr || !newPet) throw fetchErr ?? new Error('Pet not found after creation');
            setPet(mapPetData(newPet));
          }
        }
      }

      // Load postcards + menagerie in the background so the pet reveals sooner
      void loadPostcards().catch(() => {});
      void loadAllPets().catch(() => {});
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [user, loadAllPets]);

  // Swap which pet is active. Deactivates all other pets first to satisfy
  // the partial unique index `one_active_pet_per_user`. Returns
  // {ok, error?} so callers can surface failures and roll back optimistic UI.
  const setActivePetId = useCallback(async (targetId: string): Promise<{ ok: boolean; error?: string }> => {
    if (!user) return { ok: false, error: 'Not signed in' };
    if (pet?.id === targetId) return { ok: true };
    // Guard: cannot make a sheltered pet "active" — they're not in your care.
    const target = allPets.find(p => p.id === targetId);
    if (target && (target.seizedAt || target.donatedAt)) {
      return { ok: false, error: 'Pet is at the shelter — pay the fine to bring them home' };
    }
    // Optimistic local-state update for the carousel
    setAllPets(prev => prev.map(p => ({ ...p, isActive: p.id === targetId })));
    try {
      const { error: deactErr } = await supabase
        .from('home_pets')
        .update({ is_active: false })
        .eq('user_id', user.id)
        .eq('is_active', true);
      if (deactErr) throw deactErr;
      const { error: actErr } = await supabase
        .from('home_pets')
        .update({ is_active: true, last_visit: new Date().toISOString() })
        .eq('id', targetId)
        .eq('user_id', user.id);
      if (actErr) throw actErr;
      await loadPet();
      return { ok: true };
    } catch (e: any) {
      // Roll back optimistic state
      await loadAllPets();
      return { ok: false, error: e?.message || 'Swap failed' };
    }
  }, [user, pet?.id, allPets, loadPet, loadAllPets]);

  // --- Awaken a collectible into a new resting pet (Phase 2) ---
  // Validates slot capacity + gem balance, deducts gems, and inserts a
  // new home_pets row linked to the source collectible.
  const awakenCollectible = useCallback(async (collectibleId: string): Promise<{ ok: boolean; error?: string }> => {
    if (!user) return { ok: false, error: 'Not signed in' };

    // Re-validate against fresh server state (race safety)
    const [{ data: collectible }, { data: profile }, { data: existingPets }] = await Promise.all([
      supabase.from('collectibles').select('id, game_id, rarity').eq('id', collectibleId).maybeSingle(),
      supabase.from('profiles').select('gems, subscription_tier').eq('user_id', user.id).single(),
      supabase.from('home_pets').select('id, collectible_id').eq('user_id', user.id),
    ]);

    if (!collectible) return { ok: false, error: 'Collectible not found' };
    if (!profile) return { ok: false, error: 'Profile not found' };

    const tier = (profile.subscription_tier as string) || 'free';
    const limit = tier === 'ultra' ? Infinity : tier === 'pro' ? 5 : 2;
    const currentCount = existingPets?.length ?? 0;
    if (currentCount >= limit) {
      return { ok: false, error: tier === 'free' ? 'Slots full — upgrade to Pro' : 'Slots full' };
    }

    // Already linked
    if (existingPets?.some(p => p.collectible_id === collectibleId)) {
      return { ok: false, error: 'Already awakened' };
    }

    const rarity = (collectible.rarity || 'common') as string;
    const COSTS: Record<string, number> = {
      common: 50, uncommon: 100, rare: 250, epic: 500, legendary: 1000,
    };
    const cost = COSTS[rarity] ?? 50;
    if ((profile.gems ?? 0) < cost) {
      return { ok: false, error: `Need ${cost} gems` };
    }

    // Derive species from collectible game_id. Use pixel-animals sprite
    // registry (full 40+ species set) — getSpeciesConfig only covers 11.
    const { getSpeciesConfig } = await import('./species-config');
    const { getAnimalById } = await import('@/lib/pixel-animals');
    const parts = collectible.game_id.split('-');
    const animalName = parts[parts.length - 1];
    const sprite = getAnimalById(animalName);
    const species = sprite ? animalName : 'cat';
    const config = getSpeciesConfig(species);
    const emoji = sprite?.emoji || (collectible as any).icon || config.emoji;

    // Deduct gems
    const { error: gemErr } = await supabase
      .from('profiles')
      .update({ gems: (profile.gems ?? 0) - cost })
      .eq('user_id', user.id);
    if (gemErr) return { ok: false, error: gemErr.message };

    // Insert new resting pet
    const { error: insertErr } = await supabase
      .from('home_pets')
      .insert({
        user_id: user.id,
        species,
        emoji,
        rarity,
        collectible_id: collectibleId,
        naming_complete: false,
        is_active: false,
        stage: 'awake', // skip dormant — they earned it
      });
    if (insertErr) {
      // Refund gems on failure
      await supabase.from('profiles').update({ gems: profile.gems }).eq('user_id', user.id);
      return { ok: false, error: insertErr.message };
    }

    await loadAllPets();
    return { ok: true };
  }, [user, loadAllPets]);

  const loadPostcards = useCallback(async () => {
    if (!user) return;
    // Check for zoo residents
    const { data: residents } = await supabase
      .from('zoo_residents')
      .select('*')
      .eq('original_owner_id', user.id)
      .is('rescued_at', null);

    if (!residents || residents.length === 0) return;

    // Check for unread postcards
    const { data: existingCards } = await supabase
      .from('zoo_postcards')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10);

    const unread = (existingCards || []).filter(c => !c.read);
    setUnreadPostcardCount(unread.length);

    // Generate new postcards for residents that haven't had one in 7 days
    const { getPostcardMessage } = await import('./postcard-messages');
    const now = Date.now();

    for (const resident of residents) {
      const lastCard = (existingCards || []).find(c => c.resident_id === resident.id);
      const lastCardTime = lastCard ? new Date(lastCard.created_at).getTime() : 0;
      const daysSinceCard = (now - lastCardTime) / (1000 * 60 * 60 * 24);

      // Faster cadence (2 days) when owner has no unread cards, otherwise 7 days
      const hasUnread = unread.length > 0;
      const cadenceDays = hasUnread ? 7 : 2;
      if (daysSinceCard >= cadenceDays) {
        const cardCount = (existingCards || []).filter(c => c.resident_id === resident.id).length;
        const message = getPostcardMessage(resident.name || 'Your pet', cardCount);

        await supabase.from('zoo_postcards').insert({
          resident_id: resident.id,
          owner_id: user.id,
          message,
        });

        setUnreadPostcardCount(prev => prev + 1);
      }
    }

    // Re-fetch for display
    const { data: allCards } = await supabase
      .from('zoo_postcards')
      .select('id, message, resident_id, read')
      .eq('owner_id', user.id)
      .eq('read', false)
      .order('created_at', { ascending: false })
      .limit(5);

    if (allCards && allCards.length > 0) {
      // Map resident info
      const resMap = new Map(residents.map(r => [r.id, r]));
      setPostcards(allCards.map(c => {
        const res = resMap.get(c.resident_id);
        return {
          id: c.id,
          message: c.message,
          residentName: res?.name || 'Your pet',
          residentEmoji: res?.emoji || '🐾',
          residentSpecies: res?.species || '',
          residentRarity: res?.rarity || 'common',
        };
      }));
      setUnreadPostcardCount(allCards.length);
    }
  }, [user]);

  function mapPetData(data: any, decayed?: { nourishment: number; happiness: number; cleanliness: number; rest: number }): HomePetState {
    return {
      id: data.id,
      name: data.name,
      species: data.species,
      emoji: data.emoji,
      rarity: data.rarity,
      namingComplete: data.naming_complete ?? false,
      nourishmentValue: decayed?.nourishment ?? Number(data.nourishment_value ?? 100),
      happinessValue: decayed?.happiness ?? Number(data.happiness_value ?? 100),
      cleanlinessValue: decayed?.cleanliness ?? Number(data.cleanliness_value ?? 100),
      restValue: decayed?.rest ?? Number(data.rest_value ?? 100),
      currentStreak: data.current_streak ?? 0,
      bestStreak: data.best_streak ?? 0,
      lastCareDay: data.interaction_day_reset ?? null,
      roomItems: data.room_items ?? [],
      createdAt: data.created_at ?? new Date().toISOString(),
      stage: data.stage ?? 'dormant',
      dominantMood: data.dominant_mood ?? null,
      mutationTraits: data.mutation_traits ?? {},
      duelRating: (data as any).duel_rating ?? 1000,
      gamesPlayedCount: data.games_played_count ?? 0,
      hibernationStart: data.hibernation_start ?? null,
      allStatsInteracted: data.all_stats_interacted ?? {},
      nourishmentUpdatedAt: data.nourishment_updated_at ?? new Date().toISOString(),
      happinessUpdatedAt: data.happiness_updated_at ?? new Date().toISOString(),
      cleanlinessUpdatedAt: data.cleanliness_updated_at ?? new Date().toISOString(),
      restUpdatedAt: data.rest_updated_at ?? new Date().toISOString(),
      lastVisit: data.last_visit,
      neglectStrikes: data.neglect_strikes ?? 0,
      seizedAt: data.seized_at ?? null,
      seizureFine: data.seizure_fine ?? 200,
      communityServiceRemaining: data.community_service_remaining ?? 0,
      donatedAt: data.donated_at ?? null,
      seizedReason: data.seized_reason ?? null,
      serviceTotal: (data as any).service_total ?? 1,
    };
  }

  useEffect(() => {
    if (!user) {
      // Signed out: drop the previous player's pet so the stage returns to guest mode.
      setPet(null);
      setAllPets([]);
      setPostcards([]);
      setUnreadPostcardCount(0);
      setNeglectTier('none');
      setShowSeizureCutscene(false);
    }
  }, [user]);
  useEffect(() => { loadPet(); }, [loadPet]);
  useEffect(() => {
    const onHatched = () => { loadPet(); };
    window.addEventListener('gamezoo:pet-hatched', onHatched);
    return () => window.removeEventListener('gamezoo:pet-hatched', onHatched);
  }, [loadPet]);

  // Client-side stat decay ticker
  useEffect(() => {
    if (!pet || pet.stage === 'dormant' || pet.seizedAt || pet.donatedAt) return;
    const interval = setInterval(() => {
      setPet(prev => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          nourishmentValue: calculateDecayedStat(prev.nourishmentValue, prev.nourishmentUpdatedAt, DEPLETION_RATES.nourishment * stageDecayFactor(prev.stage)),
          happinessValue: calculateDecayedStat(prev.happinessValue, prev.happinessUpdatedAt, DEPLETION_RATES.happiness * stageDecayFactor(prev.stage)),
          cleanlinessValue: calculateDecayedStat(prev.cleanlinessValue, prev.cleanlinessUpdatedAt, DEPLETION_RATES.cleanliness * stageDecayFactor(prev.stage)),
          restValue: calculateRestStat(prev.restValue, prev.restUpdatedAt, stageDecayFactor(prev.stage)),
        };
        // Update neglect tier on decay
        const tier = getNeglectTier({
          nourishment: updated.nourishmentValue,
          happiness: updated.happinessValue,
          cleanliness: updated.cleanlinessValue,
          rest: updated.restValue,
        }, prev.neglectStrikes);
        setNeglectTier(tier);
        return updated;
      });
    }, 30000);
    return () => clearInterval(interval);
  }, [pet?.stage, pet?.seizedAt, pet?.donatedAt]);

  const namePet = useCallback(async (name: string) => {
    if (!pet) return;
    const { error: err } = await supabase
      .from('home_pets')
      .update({ name, naming_complete: true })
      .eq('id', pet.id);
    if (!err) {
      setPet(prev => prev ? { ...prev, name, namingComplete: true } : null);
      // Quest tracker: pet bond rung needs name + any care
      import("@/hooks/use-quest-tracker").then(({ emitQuestComplete }) => {
        emitQuestComplete("rung4_pet_bond", "Bond +1");
      }).catch(() => {});
    }
  }, [pet]);

  const interactStat = useCallback(async (statKey: 'nourishment' | 'cleanliness' | 'happiness' | 'rest') => {
    if (!pet || pet.stage === 'dormant' || pet.seizedAt || pet.donatedAt) return;

    navigator.vibrate?.(50);

    const animMap: Record<string, string> = {
      nourishment: 'food',
      cleanliness: 'bath',
      happiness: 'play',
      rest: 'sleep',
    };
    setActiveItemAnim(animMap[statKey]);
    const animTimeout = statKey === 'cleanliness' ? 10000 : 3000;
    setTimeout(() => setActiveItemAnim(null), animTimeout);

    const now = new Date().toISOString();
    const currentVal = pet[`${statKey}Value` as keyof HomePetState] as number;
    const newVal = Math.min(100, currentVal + RECOVERY_AMOUNTS[statKey]);

    const newInteracted = { ...pet.allStatsInteracted, [statKey]: true };

    let newStage = pet.stage;
    if (pet.stage === 'awake') {
      const allFour = ['nourishment', 'cleanliness', 'happiness', 'rest'].every(k => newInteracted[k]);
      if (allFour) newStage = 'playful';
    }

    // Daily care streak: any care action on consecutive local days. 7 days → Bonded.
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const yd = new Date(d.getTime() - 86400000);
    const yesterday = `${yd.getFullYear()}-${String(yd.getMonth() + 1).padStart(2, '0')}-${String(yd.getDate()).padStart(2, '0')}`;
    const { data: streakRow } = await supabase.from('home_pets')
      .select('current_streak, best_streak, interaction_day_reset').eq('id', pet.id).maybeSingle();
    const lastDay = streakRow?.interaction_day_reset ?? null;
    let careStreak = streakRow?.current_streak ?? 0;
    const streakChanged = lastDay !== today;
    if (streakChanged) careStreak = lastDay === yesterday ? careStreak + 1 : 1;
    const bestStreak = Math.max(streakRow?.best_streak ?? 0, careStreak);
    if (newStage === 'playful' && careStreak >= 7) newStage = 'bonded';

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
    if (streakChanged) {
      updatePayload.current_streak = careStreak;
      updatePayload.best_streak = bestStreak;
      updatePayload.interaction_day_reset = today;
    }

    await supabase.from('home_pets').update(updatePayload).eq('id', pet.id);

    setPet(prev => prev ? {
      ...prev,
      [`${statKey}Value`]: newVal,
      [`${statKey}UpdatedAt`]: now,
      allStatsInteracted: newInteracted,
      stage: newStage,
      currentStreak: careStreak,
      bestStreak,
      lastCareDay: streakChanged ? today : prev.lastCareDay,
    } as HomePetState : null);

    return newStage !== pet.stage ? newStage : null;
  }, [pet]);

  const checkAwakening = useCallback(async () => {
    if (!pet || pet.stage !== 'dormant') return null;

    const { count } = await supabase
      .from('game_sessions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user!.id);

    const totalGames = count ?? 0;
    if (totalGames < 3) return null;

    const { data: sessions } = await supabase
      .from('game_sessions')
      .select('game_id')
      .eq('user_id', user!.id)
      .order('played_at', { ascending: false })
      .limit(3);

    if (!sessions || sessions.length < 3) return null;

    const { GAMES } = await import('@/lib/games-data');
    const genres = sessions
      .map(s => GAMES.find(g => g.id === s.game_id)?.genre)
      .filter(Boolean) as string[];

    const mood = calculateMood(genres);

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

  // --- Voluntary donation ---
  const donatePet = useCallback(async () => {
    if (!pet || !user) return;

    const now = new Date().toISOString();
    // Mark as donated AND inactive so a sibling can take over
    await supabase.from('home_pets').update({
      donated_at: now,
      seized_reason: 'voluntary',
      is_active: false,
    }).eq('id', pet.id);

    // Add to zoo
    await supabase.from('zoo_residents').insert({
      original_owner_id: user.id,
      species: pet.species,
      emoji: pet.emoji,
      name: pet.name,
      rarity: pet.rarity,
      reason: 'donated',
    });

    // Try to auto-promote a healthy sibling so the widget keeps functioning
    const { data: nextHealthy } = await supabase
      .from('home_pets')
      .select('id')
      .eq('user_id', user.id)
      .neq('id', pet.id)
      .is('seized_at', null)
      .is('donated_at', null)
      .order('awakened_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (nextHealthy) {
      await supabase.from('home_pets').update({
        is_active: true,
        last_visit: now,
      }).eq('id', nextHealthy.id);
      await loadPet();
    } else {
      setPet(prev => prev ? { ...prev, donatedAt: now, seizedReason: 'voluntary' } : null);
      await loadAllPets();
    }
  }, [pet, user, loadPet, loadAllPets]);

  // --- Start new egg (after donation/seizure or as alternative to fine) ---
  // ONE-PET-PER-CARD: insert a brand-new home_pets row tied to a collectible
  // that has NEVER been used to birth a pet. Used cards (even if the resulting
  // pet was donated/seized/adopted-away) stay locked forever.
  const [noCardsLeft, setNoCardsLeft] = useState(false);

  const startNewEgg = useCallback(async () => {
    if (!user) return;

    // Find every collectible_id ever consumed (active, donated, seized, adopted-away)
    const { data: usedRows } = await supabase
      .from('home_pets')
      .select('collectible_id')
      .eq('user_id', user.id);
    const usedIds = new Set(((usedRows ?? []).map((r: any) => r.collectible_id).filter(Boolean)) as string[]);

    // Find unused collectibles (rarest first)
    const RARITY_RANK: Record<string, number> = { legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
    const { data: collectibles } = await supabase
      .from('collectibles')
      .select('id, game_id, rarity, icon')
      .eq('user_id', user.id);

    const unused = (collectibles ?? [])
      .filter((c: any) => !usedIds.has(c.id))
      .sort((a: any, b: any) => (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0));

    if (unused.length === 0) {
      // Nothing to hatch — surface the "no cards left" state to the UI
      setNoCardsLeft(true);
      await loadAllPets();
      return;
    }

    const { getSpeciesConfig } = await import('./species-config');
    const { getAnimalById } = await import('@/lib/pixel-animals');

    let chosen: any = null;
    let species = '';
    for (const col of unused) {
      const parts = (col.game_id || '').split('-');
      const animalName = parts[parts.length - 1];
      const sprite = getAnimalById(animalName);
      if (sprite) {
        chosen = col;
        species = animalName;
        break;
      }
    }
    // Fallback: just take the first unused card and use a default species
    if (!chosen) {
      chosen = unused[0];
      const COMMON_POOL = ['cat', 'dog', 'rabbit', 'penguin', 'parrot'];
      species = COMMON_POOL[Math.floor(Math.random() * COMMON_POOL.length)];
    }

    const rarity = chosen.rarity || 'common';
    const config = getSpeciesConfig(species);
    const emoji = chosen.icon || config.emoji;

    // Deactivate any currently-active pet (the donated/seized one usually is
    // already inactive — this is a safety net for the partial unique index).
    await supabase
      .from('home_pets')
      .update({ is_active: false })
      .eq('user_id', user.id)
      .eq('is_active', true);

    // Insert NEW row, tied immutably to this collectible card
    const { data: created, error: insertErr } = await supabase
      .from('home_pets')
      .insert({
        user_id: user.id,
        species,
        emoji,
        rarity,
        collectible_id: chosen.id,
        is_active: true,
        naming_complete: false,
        stage: 'dormant',
      })
      .select('id')
      .single();

    if (insertErr || !created) {
      // Roll back deactivation if insert failed
      await loadPet();
      return;
    }

    setNoCardsLeft(false);
    await loadPet();
  }, [user, loadPet, loadAllPets]);

  // --- Pay fine & start community service ---
  const payFineAndStartService = useCallback(async () => {
    if (!pet || !user) return;
    await loadPet(); // Refresh state
  }, [pet, user, loadPet]);

  // --- Check community service progress (ALL sheltered pets, not just active) ---
  const checkCommunityService = useCallback(async () => {
    if (!user) return;
    const { data: rows } = await supabase
      .from('home_pets')
      .select('id, species, seized_at, donated_at, service_total, community_service_remaining')
      .eq('user_id', user.id)
      .or('seized_at.not.is.null,donated_at.not.is.null');

    let activeRemaining: number | undefined;
    let changed = false;
    for (const r of (rows ?? []) as any[]) {
      // Seized pets earn their way home automatically from wins; donated pets
      // only once service has been started.
      if (!r.seized_at && (r.community_service_remaining ?? 0) <= 0) continue;
      const referenceDate = r.seized_at || r.donated_at;
      const { count } = await supabase
        .from('game_sessions')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('is_win', true)
        .gte('played_at', referenceDate);
      const serviceTotal = r.service_total ?? 1;
      const remaining = Math.max(0, serviceTotal - (count ?? 0));
      if (r.id === pet?.id) activeRemaining = remaining;

      if (remaining === 0) {
        const now = new Date().toISOString();
        await supabase.from('home_pets').update({
          seized_at: null, seized_reason: null, donated_at: null,
          neglect_strikes: 0, community_service_remaining: 0,
          nourishment_value: 50, happiness_value: 50, cleanliness_value: 50, rest_value: 50,
          nourishment_updated_at: now, happiness_updated_at: now,
          cleanliness_updated_at: now, rest_updated_at: now,
        }).eq('id', r.id);
        await supabase.from('zoo_residents').update({ rescued_at: now })
          .eq('original_owner_id', user.id)
          .eq('species', r.species)
          .is('rescued_at', null);
        changed = true;
      } else if (remaining !== r.community_service_remaining) {
        await supabase.from('home_pets').update({ community_service_remaining: remaining }).eq('id', r.id);
        changed = true;
      }
    }
    if (changed) await Promise.all([loadAllPets(), loadPet()]);
    return activeRemaining;
  }, [pet?.id, user, loadPet, loadAllPets]);

  // --- Complete community service / welcome home ---
  const completeRedemption = useCallback(async () => {
    if (!pet || !user) return;

    const now = new Date().toISOString();
    await supabase.from('home_pets').update({
      seized_at: null,
      seized_reason: null,
      donated_at: null,
      neglect_strikes: 0,
      community_service_remaining: 0,
      nourishment_value: 50,
      happiness_value: 50,
      cleanliness_value: 50,
      rest_value: 50,
      nourishment_updated_at: now,
      happiness_updated_at: now,
      cleanliness_updated_at: now,
      rest_updated_at: now,
    }).eq('id', pet.id);

    // Mark zoo resident as rescued
    await supabase.from('zoo_residents').update({
      rescued_at: now,
    }).eq('original_owner_id', user.id)
      .eq('species', pet.species)
      .is('rescued_at', null);

    await loadPet();
  }, [pet, user, loadPet]);

  // --- Bulk pay fines for multiple sheltered pets in one flow ---
  // Single gem deduction + per-pet community-service init. Partial failures
  // are surfaced via failedIds (we don't refund — gems are cheap, retry per pet).
  const bulkRedeemFines = useCallback(async (petIds: string[]): Promise<{
    ok: boolean;
    paidAmount: number;
    redeemedIds: string[];
    failedIds: string[];
    error?: string;
  }> => {
    if (!user) return { ok: false, paidAmount: 0, redeemedIds: [], failedIds: petIds, error: 'Not signed in' };
    if (petIds.length === 0) return { ok: false, paidAmount: 0, redeemedIds: [], failedIds: [], error: 'No pets selected' };

    // Re-fetch fresh state for race safety
    const [{ data: profile }, { data: rows }] = await Promise.all([
      supabase.from('profiles').select('gems').eq('user_id', user.id).single(),
      supabase
        .from('home_pets')
        .select('id, seizure_fine, service_total, seized_at, donated_at, community_service_remaining')
        .in('id', petIds)
        .eq('user_id', user.id),
    ]);

    if (!profile) return { ok: false, paidAmount: 0, redeemedIds: [], failedIds: petIds, error: 'Profile not found' };

    // Validate each pet still eligible (sheltered + no service in progress)
    const eligible = (rows ?? []).filter(
      (r: any) => (r.seized_at || r.donated_at) && (r.community_service_remaining ?? 0) === 0,
    );
    if (eligible.length === 0) {
      return { ok: false, paidAmount: 0, redeemedIds: [], failedIds: petIds, error: 'No eligible pets' };
    }

    const totalFine = eligible.reduce((sum: number, r: any) => sum + (r.seizure_fine ?? 200), 0);
    const currentGems = profile.gems ?? 0;
    if (currentGems < totalFine) {
      return { ok: false, paidAmount: 0, redeemedIds: [], failedIds: petIds, error: `Need ${totalFine - currentGems} more gems` };
    }

    // Single atomic gem deduction
    const { error: gemErr } = await supabase
      .from('profiles')
      .update({ gems: currentGems - totalFine })
      .eq('user_id', user.id);
    if (gemErr) {
      return { ok: false, paidAmount: 0, redeemedIds: [], failedIds: petIds, error: gemErr.message };
    }

    // Per-pet update — partial failures don't trigger refund
    const redeemedIds: string[] = [];
    const failedIds: string[] = [];
    for (const r of eligible) {
      const { error: petErr } = await supabase
        .from('home_pets')
        .update({ community_service_remaining: r.service_total ?? 1 })
        .eq('id', r.id);
      if (petErr) {
        failedIds.push(r.id);
        console.error('bulkRedeemFines: failed for pet', r.id, petErr);
      } else {
        redeemedIds.push(r.id);
      }
    }

    // Pets that weren't even eligible count as failed
    for (const id of petIds) {
      if (!redeemedIds.includes(id) && !failedIds.includes(id)) {
        failedIds.push(id);
      }
    }

    await Promise.all([loadAllPets(), loadPet()]);

    return {
      ok: redeemedIds.length > 0,
      paidAmount: totalFine,
      redeemedIds,
      failedIds,
    };
  }, [user, loadAllPets, loadPet]);

  // --- Mark postcard as read ---
  const markPostcardRead = useCallback(async (postcardId: string) => {
    await supabase.from('zoo_postcards').update({ read: true }).eq('id', postcardId);
    setPostcards(prev => prev.filter(p => p.id !== postcardId));
    setUnreadPostcardCount(prev => Math.max(0, prev - 1));
  }, []);

  const dismissSeizureCutscene = useCallback(() => {
    setShowSeizureCutscene(false);
  }, []);

  // --- Rare mood events ---
  // Persists for 6h after the cinematic dismisses so the user can share it
  // multiple times. Stored on home_pets.current_rare_mood + _until.
  const [currentRareMood, setCurrentRareMood] = useState<string | null>(null);
  const [moodRecap, setMoodRecap] = useState<MoodLogEntry[]>([]);

  const checkRareMood = useCallback(async () => {
    if (!pet || !user) return;
    const { data } = await supabase
      .from('home_pets')
      .select('next_rare_mood, rare_mood_log, current_rare_mood, current_rare_mood_until')
      .eq('id', pet.id)
      .single();
    if (!data) return;

    const now = new Date();

    // If a persisted rare mood is still alive, surface it (no cinematic — sticker only)
    const until = (data as any).current_rare_mood_until;
    if ((data as any).current_rare_mood && until && new Date(until) > now) {
      setCurrentRareMood((data as any).current_rare_mood);
      return;
    }

    if (!data.next_rare_mood) {
      const daysOut = 7 + Math.random() * 5;
      const nextDate = new Date(now.getTime() + daysOut * 24 * 60 * 60 * 1000);
      await supabase.from('home_pets').update({
        next_rare_mood: nextDate.toISOString(),
      }).eq('id', pet.id);
      return;
    }

    const scheduledTime = new Date(data.next_rare_mood);
    if (now < scheduledTime) return;

    const { RARE_MOODS } = await import('./mood-config');
    const rareMood = RARE_MOODS[Math.floor(Math.random() * RARE_MOODS.length)];

    const daysOut = 7 + Math.random() * 5;
    const nextDate = new Date(now.getTime() + daysOut * 24 * 60 * 60 * 1000);
    const newLog = [...(data.rare_mood_log || []), now.toISOString()];
    const sixHoursFromNow = new Date(now.getTime() + 6 * 60 * 60 * 1000);

    await supabase.from('home_pets').update({
      next_rare_mood: nextDate.toISOString(),
      rare_mood_log: newLog,
      current_rare_mood: rareMood,
      current_rare_mood_until: sixHoursFromNow.toISOString(),
    }).eq('id', pet.id);

    setCurrentRareMood(rareMood);
  }, [pet, user]);

  /** Force a rare-mood event (used by the Pro/Ultra Special Activities). */
  const triggerRareMood = useCallback(async (durationHours = 6) => {
    if (!pet) return;
    const { RARE_MOODS } = await import('./mood-config');
    const rareMood = RARE_MOODS[Math.floor(Math.random() * RARE_MOODS.length)];
    const until = new Date(Date.now() + durationHours * 60 * 60 * 1000);
    await supabase.from('home_pets').update({
      current_rare_mood: rareMood,
      current_rare_mood_until: until.toISOString(),
    }).eq('id', pet.id);
    setCurrentRareMood(rareMood);
  }, [pet]);

  // Append to mood_log on each loadPet, and compute "while you were gone"
  // recap if user has been away >2h.
  useEffect(() => {
    if (!pet || pet.seizedAt || pet.donatedAt) return;
    const moodNow = currentRareMood || pet.dominantMood || 'chaotic';
    const lastVisitMs = pet.lastVisit ? new Date(pet.lastVisit).getTime() : Date.now();
    const awayHours = (Date.now() - lastVisitMs) / (1000 * 60 * 60);
    (async () => {
      const { data } = await supabase
        .from('home_pets')
        .select('mood_log')
        .eq('id', pet.id)
        .single();
      const existing: MoodLogEntry[] = ((data as any)?.mood_log as MoodLogEntry[]) || [];
      const last = existing[existing.length - 1];
      const next: MoodLogEntry[] = (last && last.mood === moodNow)
        ? existing
        : [...existing, { mood: moodNow, at: new Date().toISOString() }].slice(-20);
      if (next !== existing) {
        await supabase.from('home_pets').update({ mood_log: next as any }).eq('id', pet.id);
      }
      // Surface recap only if the user was away >2h AND there are >=2 distinct moods
      if (awayHours >= 2 && next.length >= 2) {
        setMoodRecap(next.slice(-3));
      } else {
        setMoodRecap([]);
      }
    })();
  }, [pet?.id, pet?.dominantMood, currentRareMood]);

  useEffect(() => {
    if (pet && pet.stage !== 'dormant' && !pet.seizedAt && !pet.donatedAt) {
      checkRareMood();
    }
  }, [pet?.id, pet?.stage]);

  // Check community service for every sheltered pet on mount / pet change
  useEffect(() => {
    if (user?.id) void checkCommunityService().catch(() => {});
  }, [user?.id, pet?.id, pet?.seizedAt, pet?.donatedAt]);

  const dismissRareMood = useCallback(async () => {
    // Don't immediately wipe persistence — only clear the cinematic flag.
    // The 6h persistence stays so the sticker keeps showing.
    setCurrentRareMood(null);
  }, []);

  // ── Adoption helpers (community shelter) ────────────────────────────────
  const loadShelterAdoptable = useCallback(async () => {
    if (!user) return [] as Array<{ id: string; species: string; emoji: string; name: string | null; rarity: string; original_owner_id: string }>;
    const { data } = await supabase.rpc('get_adoptable_residents', { _limit: 40 });
    return ((data ?? []) as any[]).map((r) => ({ ...r, original_owner_id: '' })) as any;
  }, [user]);

  const adoptResident = useCallback(async (residentId: string): Promise<{ ok: boolean; error?: string; newPetId?: string }> => {
    if (!user) return { ok: false, error: 'Not signed in' };
    const { data, error } = await (supabase as any).rpc('adopt_shelter_pet', { _resident_id: residentId });
    if (error) return { ok: false, error: error.message };
    await Promise.all([loadAllPets(), loadPet()]);
    return { ok: true, newPetId: (data as any)?.new_pet_id };
  }, [user, loadAllPets, loadPet]);

  // Pets currently away (seized OR donated). Drives carousel shelter tiles
  // and the global rescue banner above the Habitat row.
  const shelteredPets = allPets.filter(p => p.seizedAt || p.donatedAt);

  return {
    pet,
    allPets,
    shelteredPets,
    setActivePetId,
    awakenCollectible,
    bulkRedeemFines,
    loading,
    error,
    namePet,
    interactStat,
    reloadPet: loadPet,
    checkAwakening,
    wakeFromHibernation,
    activeItemAnim,
    isAuthenticated,
    currentRareMood,
    dismissRareMood,
    triggerRareMood,
    moodRecap,
    noCardsLeft,
    // Animal welfare
    neglectTier,
    showSeizureCutscene,
    dismissSeizureCutscene,
    donatePet,
    startNewEgg,
    payFineAndStartService,
    completeRedemption,
    checkCommunityService,
    postcards,
    unreadPostcardCount,
    markPostcardRead,
    // Adoption
    loadShelterAdoptable,
    adoptResident,
    // Allow callers (PetRedemptionDialog) to refresh after a redeem action
    loadPet,
    loadAllPets,
  };
}


