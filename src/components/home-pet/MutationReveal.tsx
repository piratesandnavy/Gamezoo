import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Dna, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { getAnimalById } from '@/lib/pixel-animals';
import { DUEL_WIN_EVENT } from '@/lib/duel-rewards';
import { readMutationState, rollDuelMutation, PET_TRIAGE_EVENT, type MutationRoll } from '@/lib/pet-mutation';
import { fireConfetti } from '@/lib/confetti';
import PetShowcasePod from './PetShowcasePod';
import CelestialWyrm from './CelestialWyrm';
import { DRAGON_TRAIT_STAGES } from './DragonTraitLayer';

interface Reveal extends MutationRoll { reason: 'duel_victory' | 'triage'; name: string; species: string; rarity: string; mood: string | null }

/** Global jackpot screen: every duel win rolls Dragon DNA and shows the result. */
export default function MutationReveal() {
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [phase, setPhase] = useState<'spin' | 'result'>('spin');
  const busy = useRef(false);

  useEffect(() => {
    const run = async (reason: 'duel_victory' | 'triage', cores = 0) => {
      if (busy.current) return;
      busy.current = true;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const { data: pet } = await supabase
          .from('home_pets')
          .select('id, name, species, rarity, dominant_mood, mutation_traits')
          .eq('user_id', session.user.id).eq('is_active', true).limit(1).maybeSingle();
        if (!pet) return;
        const prev = (pet.mutation_traits as Record<string, any>) ?? {};
        let roll: MutationRoll;
        if (readMutationState(prev).isDragonAscended) {
          if (reason !== 'triage') return;
          // Ascended dragons just heal (cores still bank) — no roll left to give
          const traits = { ...prev, wounded: false, woundedAt: null, dragonCores: (Number(prev.dragonCores) || 0) + cores };
          await supabase.from('home_pets').update({ mutation_traits: traits }).eq('id', pet.id);
          window.dispatchEvent(new CustomEvent('gamezoo:pet-mutated', { detail: traits }));
          return;
        }
        roll = rollDuelMutation(prev, Math.random, reason, cores);
        const { error } = await supabase.from('home_pets').update({ mutation_traits: roll.traits }).eq('id', pet.id);
        if (error) return;
        setPhase('spin');
        setReveal({ ...roll, reason, name: pet.name || pet.species, species: pet.species, rarity: pet.rarity, mood: pet.dominant_mood });
        window.dispatchEvent(new CustomEvent('gamezoo:pet-mutated', { detail: roll.traits }));
      } finally { busy.current = false; }
    };
    const onWin = () => run('duel_victory');
    const onTriage = (e: Event) => run('triage', Number((e as CustomEvent).detail?.cores) || 0);
    window.addEventListener(DUEL_WIN_EVENT, onWin);
    window.addEventListener(PET_TRIAGE_EVENT, onTriage);
    return () => { window.removeEventListener(DUEL_WIN_EVENT, onWin); window.removeEventListener(PET_TRIAGE_EVENT, onTriage); };
  }, []);

  useEffect(() => {
    if (!reveal) return;
    const t = setTimeout(() => {
      setPhase('result');
      navigator.vibrate?.(reveal.ascended ? [40, 60, 40, 60, 120] : [30, 40, 60]);
      fireConfetti();
    }, 1800);
    return () => clearTimeout(t);
  }, [reveal]);

  const newTrait = reveal ? DRAGON_TRAIT_STAGES.filter((t) => reveal.before < t.at && reveal.after >= t.at).pop() : undefined;
  const sprite = reveal ? getAnimalById(reveal.species) ?? null : null;
  const label = reveal?.ascended ? 'METAMORPHOSIS!' : reveal?.anomaly ? 'ANOMALOUS LEAP!' : reveal?.reason === 'triage' ? 'SCARS AWAKEN DRAGON DNA' : 'DRAGON DNA AWAKENS';

  return (
    <AnimatePresence>
      {reveal && (
        <motion.div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-background/90 p-6 backdrop-blur-md"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          {phase === 'result' && (
            <motion.div className="pointer-events-none absolute inset-0 bg-foreground"
              initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} transition={{ duration: 0.6 }} />
          )}
          <motion.div
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{ background: 'conic-gradient(from 0deg, hsl(var(--primary)/0.5), hsl(var(--secondary)/0.5), hsl(var(--accent)/0.5), hsl(var(--primary)/0.5))', filter: 'blur(80px)' }}
            animate={{ rotate: 360 }} transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
          />
          <motion.div
            className="relative flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-primary/40 bg-card/80 p-6 text-center"
            initial={{ scale: 0.8, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 15 }}
          >
            <p className="flex items-center gap-2 font-display text-[11px] tracking-[0.3em] text-primary">
              <Dna className="h-4 w-4" /> {phase === 'spin' ? 'ANALYZING DNA…' : label}
            </p>

            <div className="relative flex h-56 w-full items-center justify-center overflow-hidden">
              {phase === 'result' && reveal.ascended ? (
                <motion.div initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 12 }}>
                  <CelestialWyrm sprite={sprite} size={224} rippleKey={1} />
                </motion.div>
              ) : (
                <motion.div
                  animate={phase === 'spin' ? { x: [0, -3, 3, -2, 2, 0], filter: ['hue-rotate(0deg)', 'hue-rotate(180deg)', 'hue-rotate(360deg)'] } : { x: 0 }}
                  transition={phase === 'spin' ? { duration: 0.35, repeat: Infinity } : {}}
                >
                  <PetShowcasePod species={reveal.species} rarity={reveal.rarity} mood="happy" size={96} dragonProgress={phase === 'spin' ? reveal.before : reveal.after}
                    stats={{ nourishment: 100, happiness: 100, cleanliness: 100, rest: 100 }} />
                </motion.div>
              )}
            </div>

            <div className="w-full space-y-1.5">
              <div className="flex justify-between font-display text-[10px] tracking-widest text-muted-foreground">
                <span>ASCENSION</span>
                <span className="text-foreground">{phase === 'spin' ? reveal.before : reveal.after}%</span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full border border-primary/30 bg-muted">
                <motion.div className="h-full bg-gradient-to-r from-primary to-secondary"
                  initial={{ width: `${reveal.before}%` }}
                  animate={{ width: `${phase === 'spin' ? reveal.before : reveal.after}%` }}
                  transition={{ duration: 0.9, ease: 'easeOut' }} />
              </div>
            </div>

            {phase === 'result' && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                <h2 className="font-display text-lg text-foreground">
                  {reveal.ascended ? `${reveal.name} became a Celestial Wyrm!` : `+${reveal.gain}% Dragon DNA${reveal.reason === 'triage' ? ' · cores fed' : ''}`}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {reveal.ascended
                    ? 'Your dragon now coils around its pedestal on the homepage.'
                    : newTrait ? `${reveal.name} grew ${newTrait.label.toLowerCase()}! ${100 - reveal.after}% to go until the Celestial Wyrm.` : `${100 - reveal.after}% to go until ${reveal.name} transforms. Keep winning duels!`}
                </p>
              </motion.div>
            )}

            <Button disabled={phase === 'spin'} onClick={() => setReveal(null)} className="h-11 w-full font-display text-xs tracking-widest">
              <Sparkles className="mr-2 h-4 w-4" /> {reveal.ascended ? 'BEHOLD' : 'AWESOME'}
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
