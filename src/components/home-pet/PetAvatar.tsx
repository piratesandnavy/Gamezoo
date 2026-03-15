import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { getSpeciesConfig } from './species-config';

interface PetAvatarProps {
  species: string;
  emoji: string;
  rarity: string;
  size?: number;
  showArrival?: boolean;
}

export default function PetAvatar({ species, emoji, rarity, size = 180, showArrival = false }: PetAvatarProps) {
  const config = getSpeciesConfig(species);
  const [blinking, setBlinking] = useState(false);
  const blinkTimer = useRef<ReturnType<typeof setTimeout>>();

  // Blink system — every 4-8 seconds
  useEffect(() => {
    const scheduleBlink = () => {
      const delay = 4000 + Math.random() * 4000;
      blinkTimer.current = setTimeout(() => {
        setBlinking(true);
        setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 120);
      }, delay);
    };
    scheduleBlink();
    return () => clearTimeout(blinkTimer.current);
  }, []);

  const isLegendary = rarity === 'legendary';

  return (
    <div className="relative flex items-center justify-center">
      {/* Habitat frame */}
      <motion.div
        className="rounded-full relative flex items-center justify-center"
        style={{
          width: size + 40,
          height: size + 40,
          border: `2.5px solid rgba(255,255,255,0.85)`,
          boxShadow: `0 8px 48px ${config.frameGlow}`,
          background: `radial-gradient(circle at 55% 40%, ${config.frameGlow}, transparent 70%)`,
        }}
        initial={showArrival ? { opacity: 0.3, scale: 0.9 } : undefined}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.2, ease: 'easeOut' }}
      >
        {/* Legendary shimmer ring */}
        {isLegendary && (
          <div
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
              background: 'conic-gradient(from 0deg, transparent, rgba(124,58,237,0.3), transparent, rgba(0,229,255,0.2), transparent)',
              animation: 'spin 8s linear infinite',
            }}
          />
        )}

        {/* Pet emoji with breathing */}
        <motion.div
          className="flex items-center justify-center select-none"
          style={{ fontSize: size * 0.5 }}
          initial={showArrival ? { y: 80, opacity: 0 } : undefined}
          animate={{
            y: 0,
            opacity: 1,
            scale: [1, 1.025, 1],
          }}
          transition={{
            y: showArrival ? { type: 'spring', stiffness: 200, damping: 18, delay: 0.6 } : undefined,
            opacity: showArrival ? { duration: 0.6, delay: 0.6 } : undefined,
            scale: { duration: 3.5, ease: 'easeInOut', repeat: Infinity },
          }}
        >
          {/* Blink overlay — dims the emoji briefly */}
          <span
            style={{
              transition: 'opacity 0.12s ease',
              opacity: blinking ? 0.3 : 1,
              filter: blinking ? 'brightness(0.6)' : 'none',
            }}
          >
            {emoji}
          </span>
        </motion.div>
      </motion.div>
    </div>
  );
}
