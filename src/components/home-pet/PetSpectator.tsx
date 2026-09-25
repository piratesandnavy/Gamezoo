import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import PetShowcasePod from './PetShowcasePod';

export interface SpectatorPet { name: string; species: string; rarity: string; level?: number; mood?: string | null }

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

  useEffect(() => {
    if (!pet) return;
    const t = setInterval(() => setI((n) => n + 1), 5000);
    return () => clearInterval(t);
  }, [pet]);

  if (!pet) return null;
  const line = TAUNTS[i % TAUNTS.length].replace('{score}', String(state.scoreToBeat ?? '?'));

  return (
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
        stats={{ nourishment: 90, happiness: 90, cleanliness: 90, rest: 90 }}
      />
    </motion.div>
  );
}
