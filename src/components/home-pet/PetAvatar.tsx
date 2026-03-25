import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { getSpeciesConfig } from './species-config';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById } from '@/lib/pixel-animals';
import type { MoodKey } from './mood-config';
import { MOOD_VISUALS } from './mood-config';
import MoodParticles from './MoodParticles';

interface PetAvatarProps {
  species: string;
  emoji: string;
  rarity: string;
  size?: number;
  showArrival?: boolean;
  dominantMood?: string | null;
}

export default function PetAvatar({ species, emoji, rarity, size = 180, showArrival = false, dominantMood }: PetAvatarProps) {
  const config = getSpeciesConfig(species);
  const [blinking, setBlinking] = useState(false);
  const blinkTimer = useRef<ReturnType<typeof setTimeout>>();

  const sprite = getAnimalById(species);
  const scale = Math.max(1, Math.round((size * 0.5) / 32));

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
  const moodKey = dominantMood as MoodKey | undefined;
  const moodVis = moodKey && MOOD_VISUALS[moodKey] ? MOOD_VISUALS[moodKey] : null;
  const isChaotic = moodKey === 'chaotic';

  return (
    <div className="relative flex items-center justify-center">
      {/* Mood aura */}
      {moodVis && (
        <div
          className="absolute rounded-full pointer-events-none"
          style={{
            width: size + 20,
            height: size + 20,
            background: `radial-gradient(circle, ${moodVis.auraColor}, transparent 70%)`,
            boxShadow: moodVis.auraGlow,
            animation: isChaotic ? 'mood-chaotic-hue 4s linear infinite' : 'mood-aura-pulse 3s ease-in-out infinite',
          }}
        />
      )}

      <motion.div
        className="rounded-full relative flex items-center justify-center"
        style={{
          width: size + 40,
          height: size + 40,
          border: `2.5px solid rgba(255,255,255,0.85)`,
          boxShadow: moodVis ? moodVis.auraGlow : `0 8px 48px ${config.frameGlow}`,
          background: `radial-gradient(circle at 55% 40%, ${config.frameGlow}, transparent 70%)`,
        }}
        initial={showArrival ? { opacity: 0.3, scale: 0.9 } : undefined}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.2, ease: 'easeOut' }}
      >
        {isLegendary && (
          <div
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
              background: 'conic-gradient(from 0deg, transparent, rgba(124,58,237,0.3), transparent, rgba(0,229,255,0.2), transparent)',
              animation: 'spin 8s linear infinite',
            }}
          />
        )}

        <motion.div
          className="flex items-center justify-center select-none"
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
          <span
            style={{
              transition: 'opacity 0.12s ease, filter 0.4s ease',
              opacity: blinking ? 0.3 : 1,
              filter: blinking
                ? 'brightness(0.6)'
                : moodVis
                ? moodVis.filter
                : 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {sprite ? (
              <PixelAnimal sprite={sprite} scale={scale} />
            ) : (
              <span style={{ fontSize: size * 0.5 }}>{emoji}</span>
            )}
          </span>
        </motion.div>
      </motion.div>

      {/* Mood particles */}
      {moodVis && moodKey && (
        <MoodParticles mood={moodKey} size={size} />
      )}
    </div>
  );
}
