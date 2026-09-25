import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import PetShowcasePod from './PetShowcasePod';
import { LIVE_SCORE_EVENT } from '@/lib/live-score';

export interface SpectatorPet { name: string; species: string; rarity: string; level?: number; mood?: string | null; look?: Record<string, string> }

const TAUNTS = [
  'My human is watching… 👀',
  'You call that a run?',
  'Beat {score}. I dare you.',
  'Still waiting for a real challenge 😏',
  'Go on, surprise me!',
];

/** Challenger's pet spectating from the corner during a challenge game. */
export default function PetSpectator() {
  const location = useLocation();
  const state = (location.state ?? {}) as { challengerPet?: SpectatorPet; scoreToBeat?: number | null; challengerName?: string };
  const pet = location.pathname.startsWith('/game/') ? state.challengerPet : undefined;
  const [i, setI] = useState(0);
  const [live, setLive] = useState<number | null>(null);

  useEffect(() => {
    setLive(null);
    const on = (e: Event) => setLive((e as CustomEvent<number>).detail);
    window.addEventListener(LIVE_SCORE_EVENT, on);
    return () => window.removeEventListener(LIVE_SCORE_EVENT, on);
  }, [location.pathname]);

  useEffect(() => {
    if (!pet) return;
    const t = setInterval(() => setI((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, [pet]);

  if (!pet) return null;
  const line = TAUNTS[i % TAUNTS.length].replace('{score}', String(state.scoreToBeat ?? '?'));

  const target = state.scoreToBeat ?? null;
  const showBar = target != null && target > 0 && live != null && live > 0;
  const pct = showBar ? Math.min(100, (live! / target!) * 100) : 0;
  const passed = showBar && live! > target!;
  const close = showBar && !passed && pct >= 80;

  return (
    <>
    {showBar && (
      <div className="pointer-events-none fixed left-1/2 top-16 z-40 w-[min(92vw,420px)] -translate-x-1/2">
        <div className="mb-1 flex justify-between font-display text-[9px] tracking-widest">
          <span className="text-primary">YOU {live}</span>
          <span className={passed ? 'text-neon-green' : close ? 'animate-pulse text-secondary' : 'text-muted-foreground'}>
            {passed ? `👑 PASSED ${pet.name.toUpperCase()}!` : close ? 'SO CLOSE…' : `👻 ${pet.name.toUpperCase()} ${target}`}
          </span>
        </div>
        <div className="relative h-2 rounded-full border border-border bg-card/80 backdrop-blur">
          <motion.div
            className={`h-full rounded-full ${passed ? 'bg-neon-green' : 'bg-primary'}`}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 200, damping: 25 }}
          />
          {!passed && (
            <div className="absolute -top-1.5 right-0 h-5 w-0.5 bg-secondary shadow-[0_0_8px_hsl(var(--secondary))]" />
          )}
        </div>
      </div>
    )}
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="pointer-events-none fixed bottom-20 right-3 z-40 flex items-end gap-2"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          className="mb-6 max-w-[150px] rounded-xl border border-secondary/40 bg-card/90 px-2.5 py-1.5 backdrop-blur-md"
        >
          <p className="font-display text-[8px] tracking-widest text-secondary">
            {pet.name.toUpperCase()}{pet.level ? ` · LV ${pet.level}` : ''}
          </p>
          <p className="text-[11px] text-foreground">{line}</p>
          {state.scoreToBeat != null && (
            <p className="font-display text-[9px] tracking-widest text-muted-foreground">TO BEAT: {state.scoreToBeat}</p>
          )}
        </motion.div>
      </AnimatePresence>
      <PetShowcasePod
        species={pet.species}
        rarity={pet.rarity}
        mood={pet.mood ?? null}
        size={48}
        look={pet.look}
        stats={{ nourishment: 90, happiness: 90, cleanliness: 90, rest: 90 }}
      />
    </motion.div>
    </>
  );
}
