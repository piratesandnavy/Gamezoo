import { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { RareMoodKey } from './mood-config';
import { RARE_MOOD_VISUALS } from './mood-config';

interface RareMoodEventProps {
  mood: RareMoodKey | null;
  onDismiss: () => void;
}

export default function RareMoodEvent({ mood, onDismiss }: RareMoodEventProps) {
  const vis = mood ? RARE_MOOD_VISUALS[mood] : null;

  const floatingEmojis = useMemo(() => {
    if (!vis) return [];
    return Array.from({ length: 12 }, (_, i) => ({
      id: i,
      emoji: vis.particleEmojis[i % vis.particleEmojis.length],
      left: 5 + Math.random() * 90,
      delay: Math.random() * 2,
      duration: 3 + Math.random() * 3,
      size: 16 + Math.random() * 12,
    }));
  }, [vis]);

  return (
    <AnimatePresence>
      {mood && vis && (
        <motion.div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center"
          style={{ background: 'hsl(230 25% 5% / 0.95)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onDismiss}
        >
          {/* Mood-specific ambient overlay */}
          <div className="absolute inset-0 pointer-events-none" style={{ background: vis.overlayBg }} />

          {/* Floating emoji particles */}
          {floatingEmojis.map((p) => (
            <span
              key={p.id}
              className="absolute pointer-events-none"
              style={{
                left: `${p.left}%`,
                bottom: '-5%',
                fontSize: p.size,
                animation: `mood-float-up ${p.duration}s ${p.delay}s infinite ease-out`,
                opacity: 0,
              }}
            >
              {p.emoji}
            </span>
          ))}

          {/* Central reveal */}
          <motion.span
            className="text-6xl mb-4"
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: [0, 1.4, 1], rotate: 0 }}
            transition={{ type: 'spring', stiffness: 180, damping: 12 }}
          >
            {vis.emoji}
          </motion.span>

          <motion.p
            className="text-[10px] font-display tracking-[0.3em] text-muted-foreground/50 mb-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            RARE MOOD DISCOVERED
          </motion.p>

          <motion.h2
            className="font-display text-2xl tracking-widest"
            style={{ color: 'hsl(30 40% 80%)' }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            {vis.label}
          </motion.h2>

          <motion.p
            className="text-sm text-muted-foreground mt-2 text-center px-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.9 }}
          >
            Your pet's aura shifted into something special.
          </motion.p>

          <motion.p
            className="text-[10px] text-muted-foreground/40 mt-8 font-display tracking-widest"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1.5 }}
          >
            TAP TO CONTINUE
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
