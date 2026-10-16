import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/integrations/supabase/client';
import { beginHatchTrial, hatchGoal, hatchTrialUrl, type HatchTrial } from '@/lib/hatch-trials';
import { GAMES } from '@/lib/games-data';

export default function MysteryHatchCard({ collectibleId, pendingOnly = false }: { collectibleId?: string | null; pendingOnly?: boolean }) {
  const { user, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { data: trial, refetch } = useQuery({
    queryKey: ['hatch-trial', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from('hatch_trials').select('*').eq('user_id', user?.id ?? '').is('completed_at', null).maybeSingle();
      if (error) throw error;
      return data as HatchTrial | null;
    },
  });
  const start = async () => {
    setBusy(true); setError('');
    try {
      const next = trial ?? (collectibleId ? await beginHatchTrial(collectibleId) : null);
      if (!next) { navigate('/profile'); return; }
      navigate(hatchTrialUrl(next));
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not start trial'); }
    finally { setBusy(false); }
  };
  const reroll = async () => {
    if (!trial) return;
    setBusy(true); setError('');
    try {
      const { error } = await supabase.rpc('reroll_hatch_trial', { _trial_id: trial.id });
      if (error) throw error;
      await Promise.all([refetch(), refreshProfile()]);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not reroll'); }
    finally { setBusy(false); }
  };
  if (pendingOnly && (!trial || trial.pet_id)) return null;
  return <section className="mx-auto flex w-full max-w-5xl flex-col items-center gap-3 rounded-lg border border-primary/40 bg-card px-4 py-6 text-center">
    <motion.div className={`flex h-24 w-24 items-center justify-center rounded-full border-2 text-5xl ${trial?.rarity === 'legendary' ? 'border-neon-yellow bg-neon-yellow/10' : trial?.rarity === 'epic' ? 'border-secondary bg-secondary/10' : trial?.rarity === 'rare' ? 'border-accent bg-accent/10' : 'border-primary/50 bg-primary/10'}`} animate={reduce ? undefined : { rotate: [-3, 3, -3] }} transition={{ duration: 2, repeat: Infinity }}>🥚</motion.div>
    <h2 className="font-display text-lg uppercase text-primary">Mystery {trial?.rarity ?? ''} egg</h2>
    {trial ? <><p className="font-display text-sm">{GAMES.find(g => g.id === trial.game_id)?.title} · {trial.difficulty.toUpperCase()}</p><p className="text-sm text-muted-foreground">{hatchGoal(trial)}</p></> : <p className="text-sm text-muted-foreground">Your hatch trial awaits.</p>}
    <Button onClick={start} disabled={busy} className="font-display">{busy ? 'Preparing…' : trial ? 'PLAY HATCH TRIAL' : 'REVEAL MY TRIAL'}</Button>
    {trial && <Button variant="ghost" onClick={reroll} disabled={busy || (user?.gems ?? 0) < 10} className="font-display text-xs">REROLL · 10 💎</Button>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>;
}