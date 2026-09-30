import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Gem, Zap, Heart, Trophy, Home } from 'lucide-react';
import { BOUNTY_EVENT, BOUNTY_XP } from '@/lib/pet-bounties';
import { fireConfetti } from '@/lib/confetti';
import { useActivePet } from '@/lib/pet-sprite';
import PetShowcasePod from './PetShowcasePod';

/** Fire from anywhere to show the full-screen duty-fulfilled celebration. */
export const DAILY_DONE_EVENT = 'gamezoo:daily-challenge-complete';

type Kind = 'craving' | 'daily';
interface Celebration { id: number; kind: Kind; gems: number; xp: number }

/**
 * Global "Duty Fulfilled" celebration. Listens for the pet craving and the
 * daily challenge and shows one unmissable modal with the pet cheering,
 * the payout, and a clear next step. Queues if both land at once.
 */
export default function PetCelebration() {
  const pet = useActivePet();
  const navigate = useNavigate();
  const [queue, setQueue] = useState<Celebration[]>([]);
  const current = queue[0] ?? null;

  useEffect(() => {
    const push = (c: Omit<Celebration, 'id'>) => {
      setTimeout(() => {
        setQueue((q) => [...q, { ...c, id: Date.now() + Math.random() }]);
        try { fireConfetti(); } catch { /* visual only */ }
        try { navigator.vibrate?.([20, 40, 20, 40, 60]); } catch { /* optional */ }
      }, 400);
    };
    const onBounty = (e: Event) => {
      try { localStorage.setItem('gz_bounty_lobby_celebrate', '1'); } catch { /* optional */ }
      push({ kind: 'craving', gems: (e as CustomEvent).detail?.gems ?? 0, xp: BOUNTY_XP });
    };
    const onDaily = (e: Event) => {
      const d = (e as CustomEvent).detail ?? {};
      push({ kind: 'daily', gems: d.gems ?? 0, xp: d.xp ?? 0 });
    };
    window.addEventListener(BOUNTY_EVENT, onBounty);
    window.addEventListener(DAILY_DONE_EVENT, onDaily);
    return () => {
      window.removeEventListener(BOUNTY_EVENT, onBounty);
      window.removeEventListener(DAILY_DONE_EVENT, onDaily);
    };
  }, []);

  const close = useCallback(() => setQueue((q) => q.slice(1)), []);
  const petName = pet?.name ?? 'Your pet';
  const isCraving = current?.kind === 'craving';

  return (
    <AnimatePresence>
      {current && (
        <motion.div
          key={current.id}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={close}
          role="dialog" aria-modal="true" aria-label="Reward"
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ scale: 0.6, y: 40, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="relative w-full max-w-sm overflow-hidden rounded-3xl border-2 border-neon-yellow/60 bg-card p-6 text-center shadow-[0_0_60px_hsl(var(--neon-yellow)/0.35)]"
          >
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-neon-yellow/15 via-transparent to-primary/10" />

            <motion.div
              initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.15, type: 'spring', stiffness: 300 }}
              className="relative mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-neon-yellow/50 bg-neon-yellow/10 px-3 py-1 font-display text-[10px] tracking-[0.25em] text-neon-yellow"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {isCraving ? 'CRAVING SATISFIED' : 'DAILY CHALLENGE DONE'}
            </motion.div>

            <div className="relative mx-auto flex h-36 items-end justify-center">
              {pet ? (
                <motion.div animate={{ y: [0, -14, 0] }} transition={{ repeat: Infinity, duration: 0.7, ease: 'easeOut' }}>
                  <PetShowcasePod
                    species={pet.species} rarity={pet.rarity} mood="happy" size={96}
                    stats={{ nourishment: 100, happiness: 100, cleanliness: 100, rest: 100 } as any}
                  />
                </motion.div>
              ) : (
                <Trophy className="mb-6 h-20 w-20 text-neon-yellow" />
              )}
            </div>

            <h2 className="relative mt-2 font-display text-2xl font-black text-foreground">
              {petName} is thrilled!
            </h2>
            <p className="relative mt-1 text-sm text-muted-foreground">
              {isCraving
                ? `You played the game ${petName} was craving. Today's duty is done.`
                : `You beat today's target. ${petName} is proud of you.`}
            </p>

            {(current.gems > 0 || current.xp > 0) && (
              <div className="relative mt-4 flex justify-center gap-3">
                {current.gems > 0 && (
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.35, type: 'spring' }}
                    className="flex items-center gap-1.5 rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2 font-display text-lg text-neon-cyan">
                    <Gem className="h-5 w-5" /> +{current.gems}
                  </motion.div>
                )}
                {current.xp > 0 && (
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.5, type: 'spring' }}
                    className="flex items-center gap-1.5 rounded-xl border border-neon-yellow/40 bg-neon-yellow/10 px-4 py-2 font-display text-lg text-neon-yellow">
                    <Zap className="h-5 w-5" /> +{current.xp} XP
                  </motion.div>
                )}
              </div>
            )}

            <div className="relative mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <Heart className="h-3.5 w-3.5 text-secondary" /> Happiness maxed · come back tomorrow for a new one
            </div>

            <div className="relative mt-5 grid gap-2">
              <button onClick={close}
                className="min-h-12 rounded-xl bg-primary font-display tracking-wider text-primary-foreground shadow-lg">
                AWESOME!
              </button>
              <button onClick={() => { close(); navigate('/'); }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border font-display text-xs tracking-wider text-muted-foreground hover:text-foreground">
                <Home className="h-4 w-4" /> VISIT {petName.toUpperCase()}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
