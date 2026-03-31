import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface DonationFarewellProps {
  petEmoji: string;
  petName: string;
  onComplete: () => void;
}

export default function DonationFarewell({ petEmoji, petName, onComplete }: DonationFarewellProps) {
  const [phase, setPhase] = useState<'portal-open' | 'wave' | 'sink' | 'close' | 'done'>('portal-open');

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase('wave'), 600),
      setTimeout(() => setPhase('sink'), 1500),
      setTimeout(() => setPhase('close'), 2500),
      setTimeout(() => { setPhase('done'); onComplete(); }, 3500),
    ];
    return () => timers.forEach(clearTimeout);
  }, [onComplete]);

  const sparkles = useMemo(() =>
    Array.from({ length: 14 }, (_, i) => ({
      id: i,
      left: 30 + Math.random() * 40,
      delay: Math.random() * 1.5,
      duration: 1.2 + Math.random() * 1,
      driftX: -15 + Math.random() * 30,
    })), []);

  const showPortal = phase !== 'done';
  const showPet = phase === 'portal-open' || phase === 'wave' || phase === 'sink';
  const showFlash = phase === 'close';
  const showSparkles = phase === 'wave' || phase === 'sink';

  return (
    <div className="relative flex flex-col items-center justify-center py-8" style={{ minHeight: 220 }}>
      {/* Portal circle */}
      <AnimatePresence>
        {showPortal && (
          <motion.div
            className="absolute rounded-full pointer-events-none"
            style={{
              bottom: '10%',
              width: 160,
              height: 160,
              background: 'radial-gradient(circle, hsl(var(--neon-cyan) / 0.6), hsl(var(--neon-purple) / 0.4), transparent 70%)',
              boxShadow: '0 0 40px hsl(var(--neon-cyan) / 0.5), 0 0 80px hsl(var(--neon-purple) / 0.3)',
            }}
            initial={{ scale: 0, opacity: 0 }}
            animate={{
              scale: phase === 'close' ? 0 : 1,
              opacity: phase === 'close' ? 0 : 1,
            }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ duration: 0.6, ease: 'easeInOut' }}
          />
        )}
      </AnimatePresence>

      {/* Flash overlay */}
      <AnimatePresence>
        {showFlash && (
          <motion.div
            className="absolute inset-0 rounded-2xl pointer-events-none"
            style={{ background: 'white' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.7 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          />
        )}
      </AnimatePresence>

      {/* Pet emoji */}
      <AnimatePresence>
        {showPet && (
          <motion.div
            className="relative z-10 flex items-center justify-center select-none"
            style={{ fontSize: 72 }}
            initial={{ y: 0, scale: 1, opacity: 1 }}
            animate={{
              y: phase === 'sink' ? 80 : 0,
              scale: phase === 'sink' ? 0 : 1,
              opacity: phase === 'sink' ? 0 : 1,
              rotate: phase === 'wave' ? [0, 8, -8, 6, -6, 0] : 0,
            }}
            exit={{ opacity: 0 }}
            transition={{
              y: { duration: 1, ease: 'easeIn' },
              scale: { duration: 1, ease: 'easeIn' },
              opacity: { duration: 0.8 },
              rotate: { duration: 0.9, ease: 'easeInOut', repeat: phase === 'wave' ? 1 : 0 },
            }}
          >
            {petEmoji}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sparkle particles */}
      {showSparkles && sparkles.map((s) => (
        <span
          key={s.id}
          className="absolute text-yellow-400 pointer-events-none animate-sparkle-rise"
          style={{
            left: `${s.left}%`,
            bottom: '40%',
            fontSize: 12 + Math.random() * 6,
            animationDelay: `${s.delay}s`,
            animationDuration: `${s.duration}s`,
            '--drift-x': `${s.driftX}px`,
          } as React.CSSProperties}
        >
          ✦
        </span>
      ))}

      {/* Farewell text */}
      <AnimatePresence>
        {(phase === 'wave' || phase === 'sink') && (
          <motion.p
            className="absolute bottom-2 text-xs font-display tracking-wider text-muted-foreground"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            Goodbye, {petName}...
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
