import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import PetAvatar from './PetAvatar';
import { getSpeciesConfig } from './species-config';
import { playPetChime } from '@/lib/game-sounds';

interface NamingCeremonyProps {
  species: string;
  emoji: string;
  rarity: string;
  onNameConfirm: (name: string) => void;
}

type Phase = 'black' | 'room_fade' | 'text_arriving' | 'pet_arrival' | 'silence' | 'ask_name' | 'input' | 'confirm' | 'final_text' | 'done';

export default function NamingCeremony({ species, emoji, rarity, onNameConfirm }: NamingCeremonyProps) {
  const [phase, setPhase] = useState<Phase>('black');
  const [name, setName] = useState('');
  const config = getSpeciesConfig(species);

  // Phase progression with deliberate pauses
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const next = (p: Phase, delay: number) => {
      timers.push(setTimeout(() => setPhase(p), delay));
    };

    // Black screen → room fades in → "Someone is coming home" → pet arrival → silence → ask name
    next('room_fade', 500);
    next('text_arriving', 2000);
    next('pet_arrival', 5500); // text holds 2s, fades 1s
    next('silence', 7500); // pet lands at ~7s, then 2s silence
    next('ask_name', 9500);
    next('input', 10800);

    return () => timers.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (phase === 'pet_arrival') {
      playPetChime();
    }
  }, [phase]);

  const handleConfirm = useCallback(() => {
    if (name.trim().length === 0) return;
    setPhase('confirm');
    setTimeout(() => {
      setPhase('final_text');
    }, 800);
    setTimeout(() => {
      onNameConfirm(name.trim());
    }, 4800); // hold final text 3s then transition
  }, [name, onNameConfirm]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center"
      style={{ background: 'hsl(230 25% 5%)' }}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1 }}
    >
      {/* Room background — fades in */}
      <AnimatePresence>
        {phase !== 'black' && (
          <motion.div
            className="absolute inset-0"
            style={{
              background: 'radial-gradient(ellipse at 60% 40%, hsl(30 15% 14%), hsl(230 20% 8%))',
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.5 }}
          />
        )}
      </AnimatePresence>

      {/* Warm light glow */}
      {phase !== 'black' && (
        <motion.div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse at 50% 45%, rgba(255,220,180,0.08) 0%, transparent 60%)',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 2 }}
        />
      )}

      {/* "Someone is coming home." */}
      <AnimatePresence>
        {(phase === 'text_arriving') && (
          <motion.p
            className="absolute font-display text-lg md:text-xl tracking-wider text-center px-6"
            style={{ color: 'hsl(30 30% 75%)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1 }}
          >
            Someone is coming home.
          </motion.p>
        )}
      </AnimatePresence>

      {/* Pet arrival */}
      {['pet_arrival', 'silence', 'ask_name', 'input', 'confirm', 'final_text', 'done'].includes(phase) && (
        <div className="relative z-10">
          <PetAvatar
            species={species}
            emoji={emoji}
            rarity={rarity}
            size={160}
            showArrival={true}
          />
        </div>
      )}

      {/* "What will you call them?" */}
      <AnimatePresence>
        {['ask_name', 'input', 'confirm'].includes(phase) && (
          <motion.p
            className="mt-8 font-display text-base md:text-lg tracking-wider text-center"
            style={{ color: 'hsl(30 30% 70%)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8 }}
          >
            What will you call them?
          </motion.p>
        )}
      </AnimatePresence>

      {/* Name input */}
      <AnimatePresence>
        {['input', 'confirm'].includes(phase) && phase !== 'confirm' && (
          <motion.div
            className="mt-6 flex flex-col items-center gap-4 z-20"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 16))}
              placeholder="..."
              autoFocus
              className="w-64 text-center text-xl bg-transparent border-b-2 py-3 outline-none font-body placeholder:text-muted-foreground/40"
              style={{
                borderColor: 'hsl(30 25% 30%)',
                color: 'hsl(30 30% 85%)',
                caretColor: 'hsl(30 50% 60%)',
              }}
            />

            {/* "This is their name." button */}
            <AnimatePresence>
              {name.trim().length > 0 && (
                <motion.button
                  onClick={handleConfirm}
                  className="px-8 py-3 rounded-full text-sm font-body tracking-wide"
                  style={{
                    background: 'hsl(30 20% 18%)',
                    color: 'hsl(30 30% 75%)',
                    border: '1px solid hsl(30 20% 25%)',
                    boxShadow: '0 4px 24px rgba(139,90,60,0.15)',
                  }}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.3 }}
                >
                  This is their name.
                </motion.button>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Final text: "[Name] is ready to come home." */}
      <AnimatePresence>
        {phase === 'final_text' && (
          <motion.p
            className="mt-8 font-display text-lg md:text-xl tracking-wider text-center px-6"
            style={{ color: 'hsl(30 30% 80%)', textShadow: '0 0 20px rgba(255,200,130,0.2)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1 }}
          >
            {name.trim()} is ready to come home.
          </motion.p>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
