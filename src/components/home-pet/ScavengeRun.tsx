import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth-context';
import { toast } from '@/hooks/use-toast';
import { playCoin, playPetPurr } from '@/lib/game-sounds';
import { fireConfetti } from '@/lib/confetti';
import PetShowcasePod from './PetShowcasePod';
import { Compass } from 'lucide-react';
import {
  BONUS_LABELS, SCAVENGE_COOLDOWN_MS, CLUE_GEMS,
  formatCountdown, rollClue, type ArcadeClue,
} from '@/lib/pet-scavenge';

interface Props {
  petId: string;
  petName: string;
  species: string;
  rarity: string;
  mood?: string | null;
  energy: number;
  stats: { nourishment: number; happiness: number; cleanliness: number; rest: number };
  look?: Record<string, string>;
  /** Renders the trigger button; the dialog is managed internally. */
  className?: string;
  showLabel?: boolean;
}

interface Loot { gems: number; bonus: string | null }

export default function ScavengeRun({ petId, petName, species, rarity, mood, energy, look, stats, className = '', showLabel = false }: Props) {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [open, setOpen] = useState(false);
  const [lastAt, setLastAt] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [phase, setPhase] = useState<'idle' | 'digging' | 'reveal'>('idle');
  const [loot, setLoot] = useState<Loot | null>(null);
  const [clue, setClue] = useState<ArcadeClue | null>(null);

  useEffect(() => {
    supabase.from('home_pets').select('last_scavenge_at').eq('id', petId).maybeSingle()
      .then(({ data }) => setLastAt((data as any)?.last_scavenge_at ?? null));
  }, [petId]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  const remaining = lastAt ? new Date(lastAt).getTime() + SCAVENGE_COOLDOWN_MS - now : 0;
  const ready = remaining <= 0;
  const tooTired = energy < 20;

  const run = useCallback(async () => {
    setPhase('digging');
    const [{ data, error }] = await Promise.all([
      supabase.rpc('claim_pet_scavenge', { _pet_id: petId }),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
    if (error) {
      setPhase('idle');
      const msg = error.message || '';
      if (msg.includes('Pet not found')) {
        return toast({
          title: `${petName} can't go right now`,
          description: 'Your pet is at the shelter — bring them home first!',
          variant: 'destructive',
        });
      }
      return toast({ title: 'Scavenge failed', description: msg, variant: 'destructive' });
    }
    const d = data as any;
    setLoot({ gems: d.gems, bonus: d.bonus ?? null });
    setLastAt(new Date().toISOString());
    setClue(rollClue());
    setPhase('reveal');
    try { playCoin(); playPetPurr(); fireConfetti(); navigator.vibrate?.(20); } catch { /* optional */ }
    await refreshProfile();
  }, [petId, refreshProfile]);

  const openDialog = () => {
    if (tooTired) {
      return toast({ title: `${petName} is too tired…`, description: 'Feed your pet first! 🍎' });
    }
    setPhase('idle'); setLoot(null); setOpen(true);
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-label="Sniff"
        onClick={openDialog}
        className={`relative flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border text-sm active:scale-95 ${className} ${
          ready ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border/50 bg-muted/40 text-muted-foreground'
        }`}
      >
        <Compass className="h-5 w-5" aria-hidden="true" />
        <span className={`${showLabel ? '' : 'hidden md:inline md:ml-1'} font-display text-[9px] tracking-widest`}>SNIFF</span>
        {ready && <span className="absolute -right-0.5 -top-0.5 h-2 w-2 animate-pulse rounded-full bg-accent" />}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl gradient-card neon-border p-5 text-center shadow-[0_0_28px_hsl(var(--primary)/0.12)]">
          <DialogTitle className="text-center font-display text-sm tracking-widest text-primary">🧭 SNIFF</DialogTitle>

          <div className="relative flex h-[170px] items-center justify-center">
            <AnimatePresence mode="wait">
              {phase === 'digging' ? (
                <motion.div key="dig" className="flex flex-col items-center gap-2"
                  animate={{ x: [0, -50, 50, -20, 0], rotate: [0, -8, 8, 0] }}
                  transition={{ duration: 2.4 }}>
                  <PetShowcasePod species={species} rarity={rarity} mood={mood} size={96} look={look} stats={stats} />
                  <p className="font-display text-[10px] tracking-widest text-muted-foreground">SNIFFING AROUND…</p>
                </motion.div>
              ) : phase === 'reveal' && loot ? (
                <motion.div key="loot" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                  className="flex flex-col items-center gap-1">
                  <span className="text-5xl">🎁</span>
                  <p className="font-display text-2xl text-foreground">+{loot.gems} 💎</p>
                  {loot.bonus && (
                    <p className="font-display text-xs tracking-widest text-accent">{BONUS_LABELS[loot.bonus] ?? loot.bonus}</p>
                  )}
                  <p className="text-xs text-muted-foreground">{petName} came back full and happy 🍎</p>
                </motion.div>
              ) : (
                <motion.div key="idle" className="flex flex-col items-center gap-2">
                  <PetShowcasePod species={species} rarity={rarity} mood={mood} size={96} look={look} stats={stats} />
                  <p className="text-sm text-foreground">
                    {ready ? `${petName} is ready to explore!` : `Back in ${formatCountdown(remaining)}`}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {phase === 'reveal' && clue ? (
            <div className="space-y-2">
              <div className="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-left">
                <p className="text-sm text-foreground">
                  🗺️ {petName} sniffed out {CLUE_GEMS} bonus gems buried in <b>{clue.gameTitle}</b> — score {clue.target}+ to dig them up.
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setOpen(false)} className="flex-1 font-display text-[10px] tracking-widest">LATER</Button>
                <Button onClick={() => { setOpen(false); navigate(`/game/${clue.gameId}`); }}
                  className="flex-1 font-display text-[10px] tracking-widest">LAUNCH MISSION</Button>
              </div>
            </div>
          ) : (
            <Button disabled={!ready || phase === 'digging'} onClick={run}
              className="font-display text-[10px] tracking-widest disabled:opacity-50">
              {phase === 'digging' ? 'DIGGING…' : ready ? 'SEND ON A SNIFF' : `READY IN ${formatCountdown(remaining)}`}
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
