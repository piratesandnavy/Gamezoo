import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';

interface AnimalPoliceRaidProps {
  petName: string;
  petEmoji: string;
  fineAmount: number;
  gamesRequired: number;
  onDismiss: () => void;
}

export default function AnimalPoliceRaid({ petName, petEmoji, fineAmount, gamesRequired, onDismiss }: AnimalPoliceRaidProps) {
  const [phase, setPhase] = useState<'flash' | 'officers' | 'seize' | 'notice'>('flash');

  // Auto-progress through phases
  useState(() => {
    const t1 = setTimeout(() => setPhase('officers'), 1500);
    const t2 = setTimeout(() => setPhase('seize'), 3000);
    const t3 = setTimeout(() => setPhase('notice'), 4500);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[100] flex items-center justify-center"
    >
      {/* Red/blue flash background */}
      <motion.div
        className="absolute inset-0"
        animate={phase === 'flash' || phase === 'officers' ? {
          backgroundColor: ['hsla(0,80%,40%,0.4)', 'hsla(220,80%,40%,0.4)', 'hsla(0,80%,40%,0.4)'],
        } : { backgroundColor: 'hsla(0,0%,0%,0.85)' }}
        transition={phase === 'flash' || phase === 'officers' ? { duration: 0.6, repeat: Infinity } : { duration: 0.5 }}
      />

      <div className="relative z-10 flex flex-col items-center gap-4 p-6 max-w-sm mx-auto">
        {/* Officers sliding in */}
        <AnimatePresence>
          {(phase === 'officers' || phase === 'seize') && (
            <div className="flex items-center gap-8 text-5xl">
              <motion.span
                initial={{ x: -200, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ type: 'spring', damping: 12 }}
              >
                👮
              </motion.span>

              {phase === 'officers' && (
                <motion.span
                  animate={{ y: [0, -8, 0] }}
                  transition={{ duration: 0.5, repeat: Infinity }}
                  className="text-5xl"
                >
                  {petEmoji}
                </motion.span>
              )}

              {phase === 'seize' && (
                <motion.span
                  initial={{ y: 0, opacity: 1 }}
                  animate={{ y: -100, opacity: 0, scale: 0.5 }}
                  transition={{ duration: 1 }}
                  className="text-5xl"
                >
                  {petEmoji}
                </motion.span>
              )}

              <motion.span
                initial={{ x: 200, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ type: 'spring', damping: 12 }}
              >
                👮
              </motion.span>
            </div>
          )}
        </AnimatePresence>

        {/* Notice card */}
        <AnimatePresence>
          {phase === 'notice' && (
            <motion.div
              initial={{ scale: 0.5, opacity: 0, rotateZ: -5 }}
              animate={{ scale: 1, opacity: 1, rotateZ: 0 }}
              transition={{ type: 'spring', damping: 10 }}
              className="rounded-2xl border-2 border-destructive/50 bg-card p-6 text-center space-y-4 max-w-xs"
            >
              <div className="text-4xl">🚨</div>
              <h3 className="font-display text-lg tracking-wider text-destructive uppercase">
                Notice of Seizure
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                <strong>{petName}</strong> has been removed from your care due to severe neglect and taken to the <span className="text-primary">GameZoo Shelter</span>.
              </p>
              <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-3 space-y-1">
                <p className="text-xs text-muted-foreground">Redemption fine</p>
                <p className="font-display text-xl tracking-wider text-destructive">
                  💎 {fineAmount}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  + {gamesRequired} game{gamesRequired !== 1 ? 's' : ''} of community service
                </p>
              </div>
              <Button
                onClick={onDismiss}
                variant="outline"
                className="w-full font-display tracking-wider"
              >
                I understand
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
