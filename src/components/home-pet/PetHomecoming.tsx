import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { fireConfetti } from '@/lib/confetti';

const REUNION_LINES = [
  "Tadaima! 🏠",
  "I knew you'd come back for me! 💕",
  "Home sweet home!",
  "You won me back fair and square! 🏆",
  "I missed my room so much!",
  "Promise we'll stay together? 🥺",
  "My hero! ✨",
  "Let's never do that again, okay? 😤💕",
];

interface PetHomecomingProps {
  petName: string;
  petEmoji: string;
  onPlaceHome: () => void;
}

export default function PetHomecoming({ petName, petEmoji, onPlaceHome }: PetHomecomingProps) {
  const [phase, setPhase] = useState<'glow' | 'drop' | 'speak' | 'button'>('glow');
  const [line] = useState(() => REUNION_LINES[Math.floor(Math.random() * REUNION_LINES.length)]);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('drop'), 1000);
    const t2 = setTimeout(() => {
      setPhase('speak');
      fireConfetti();
      // Award Reunion bond sticker — listened to by PetStickerWidget
      try { localStorage.setItem('pet-reunion-sticker', '1'); } catch {}
      window.dispatchEvent(new CustomEvent('pet-reunion-sticker', { detail: { petName } }));
    }, 2500);
    const t3 = setTimeout(() => setPhase('button'), 4000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [petName]);

  // Play triumphant sound
  useEffect(() => {
    if (phase !== 'drop') return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      [523, 659, 784, 1047, 1319].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.1, ctx.currentTime + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.12 + 0.25);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.12);
        osc.stop(ctx.currentTime + i * 0.12 + 0.25);
      });
      setTimeout(() => ctx.close(), 1500);
    } catch {}
  }, [phase]);

  const handleShare = async () => {
    const text = `${petName} is home on GameZoo! 🏠✨`;
    try {
      if (navigator.share) {
        await navigator.share({ title: text, text, url: 'https://www.gamezoo.app' });
        return;
      }
    } catch { /* fallback */ }
    try {
      await navigator.clipboard.writeText(`${text} https://www.gamezoo.app`);
    } catch {}
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[200] flex items-center justify-center"
    >
      {/* Opaque backdrop covers the whole result card */}
      <div className="absolute inset-0 bg-background" />

      <div className="relative z-10 flex flex-col items-center gap-10 max-w-xs mx-auto text-center pt-16">
        {/* Big banner */}
        {(phase === 'speak' || phase === 'button') && (
          <motion.h2
            initial={{ scale: 0, opacity: 0, y: -20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ type: 'spring', damping: 10, delay: 0.1 }}
            className="absolute -top-2 left-1/2 -translate-x-1/2 font-display text-2xl tracking-widest text-neon-yellow whitespace-nowrap drop-shadow-[0_0_12px_hsl(var(--neon-yellow)/0.8)]"
          >
            {petName.toUpperCase()} IS HOME!
          </motion.h2>
        )}
        {/* Phase 1: Golden glow particles */}
        <AnimatePresence>
          {phase === 'glow' && (
            <motion.div
              className="flex items-center justify-center"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {[...Array(8)].map((_, i) => (
                <motion.span
                  key={i}
                  className="absolute text-lg"
                  initial={{
                    x: (Math.random() - 0.5) * 200,
                    y: (Math.random() - 0.5) * 200,
                    opacity: 0,
                    scale: 0,
                  }}
                  animate={{
                    x: 0,
                    y: 0,
                    opacity: [0, 1, 0.5],
                    scale: [0, 1.5, 1],
                  }}
                  transition={{ duration: 0.8, delay: i * 0.08 }}
                >
                  ✨
                </motion.span>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Phase 2: Pet drops in — BIG entrance */}
        {(phase === 'drop' || phase === 'speak' || phase === 'button') && (
          <motion.div
            initial={{ y: -300, scale: 0.2, opacity: 0, rotate: -15 }}
            animate={{ y: 0, scale: 3, opacity: 1, rotate: 0 }}
            transition={{ type: 'spring', damping: 7, stiffness: 90, mass: 1.2 }}
            className="text-7xl drop-shadow-[0_0_24px_hsl(var(--neon-yellow)/0.8)]"
          >
            {petEmoji}
          </motion.div>
        )}

        {/* Phase 3: Speech bubble */}
        {(phase === 'speak' || phase === 'button') && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 12 }}
            className="rounded-2xl bg-card border border-primary/30 px-5 py-3 shadow-lg"
          >
            <p className="text-sm font-display tracking-wide">{line}</p>
          </motion.div>
        )}

        {/* Phase 4: Welcome Home + Place button */}
        {phase === 'button' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3 w-full"
          >
            <h2 className="font-display text-2xl tracking-widest text-primary text-center">
              WELCOME HOME
            </h2>
            <Button
              onClick={() => {
                fireConfetti();
                onPlaceHome();
              }}
              className="w-full font-display tracking-wider gap-2 text-base py-3"
            >
              🏠 Place {petName} Home
            </Button>
            <Button
              variant="outline"
              onClick={handleShare}
              className="w-full font-display tracking-wider gap-2 text-xs"
            >
              📣 Share the reunion
            </Button>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
