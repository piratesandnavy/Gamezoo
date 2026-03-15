import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { defaultSpeciesForRarity } from './species-config';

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
}

export function useHomePet() {
  const { user, isAuthenticated } = useAuth();
  const [pet, setPet] = useState<HomePetState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        setPet({
          id: data.id,
          name: data.name,
          species: data.species,
          emoji: data.emoji,
          rarity: data.rarity,
          namingComplete: data.naming_complete ?? false,
          nourishmentValue: Number(data.nourishment_value ?? 100),
          happinessValue: Number(data.happiness_value ?? 100),
          cleanlinessValue: Number(data.cleanliness_value ?? 100),
          restValue: Number(data.rest_value ?? 100),
          currentStreak: data.current_streak ?? 0,
          bestStreak: data.best_streak ?? 0,
          roomItems: data.room_items ?? [],
          createdAt: data.created_at ?? new Date().toISOString(),
        });
      } else {
        // No pet yet — create one
        const species = defaultSpeciesForRarity('common');
        const { getSpeciesConfig } = await import('./species-config');
        const config = getSpeciesConfig(species);

        const { data: newPet, error: insertErr } = await supabase
          .from('home_pets')
          .insert({
            user_id: user.id,
            species,
            emoji: config.emoji,
            rarity: 'common',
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
        });
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { loadPet(); }, [loadPet]);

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

  return { pet, loading, error, namePet, isAuthenticated };
}
