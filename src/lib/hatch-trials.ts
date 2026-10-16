import { supabase } from '@/integrations/supabase/client';
import type { DifficultyLevel } from '@/hooks/use-difficulty';

export interface HatchTrial {
  id: string;
  collectible_id: string;
  pet_id: string | null;
  game_id: string;
  difficulty: DifficultyLevel;
  target_score: number;
  rarity: string;
}

export function hatchGoal(trial: HatchTrial) {
  return trial.game_id === 'checkers' ? 'Win the match' : `Reach ${trial.target_score} ${trial.game_id === 'flap-dash' ? 'pipes' : 'points'}`;
}

export async function beginHatchTrial(collectibleId: string) {
  const { data, error } = await supabase.rpc('begin_hatch_trial', { _collectible_id: collectibleId });
  if (error) throw error;
  return data as unknown as HatchTrial;
}

export function hatchTrialUrl(trial: HatchTrial) {
  return `/game/${trial.game_id}?hatch=${trial.id}`;
}