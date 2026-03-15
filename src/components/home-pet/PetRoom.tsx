import { useMemo } from 'react';
import { motion } from 'framer-motion';
import PetAvatar from './PetAvatar';
import type { HomePetState } from './useHomePet';

interface PetRoomProps {
  pet: HomePetState;
}

type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night' | 'late_night';

function getTimeOfDay(): TimeOfDay {
  const h = new Date().getHours();
  if (h >= 0 && h < 6) return 'late_night';
  if (h < 11) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 20) return 'evening';
  return 'night';
}

const TIME_CONFIG: Record<TimeOfDay, {
  skyGradient: string;
  roomFilter: string;
  windowIcon: string;
  label: string;
}> = {
  morning: {
    skyGradient: 'linear-gradient(180deg, #87CEEB 0%, #FFF8DC 100%)',
    roomFilter: 'brightness(1.05)',
    windowIcon: '☀️',
    label: 'Morning',
  },
  afternoon: {
    skyGradient: 'linear-gradient(180deg, #4A90D9 0%, #87CEEB 100%)',
    roomFilter: 'brightness(1)',
    windowIcon: '⛅',
    label: 'Afternoon',
  },
  evening: {
    skyGradient: 'linear-gradient(180deg, #FF8C42 0%, #FFD93D 40%, #FF6B6B 100%)',
    roomFilter: 'brightness(0.95) saturate(1.1)',
    windowIcon: '🌅',
    label: 'Evening',
  },
  night: {
    skyGradient: 'linear-gradient(180deg, #1a1a4e 0%, #2d2d7e 100%)',
    roomFilter: 'brightness(0.8)',
    windowIcon: '🌙',
    label: 'Night',
  },
  late_night: {
    skyGradient: 'linear-gradient(180deg, #0a0a2e 0%, #1a1a3e 100%)',
    roomFilter: 'brightness(0.7)',
    windowIcon: '✨',
    label: 'Late Night',
  },
};

export default function PetRoom({ pet }: PetRoomProps) {
  const timeOfDay = useMemo(() => getTimeOfDay(), []);
  const timeConfig = TIME_CONFIG[timeOfDay];

  return (
    <motion.div
      className="relative w-full max-w-md mx-auto rounded-2xl overflow-hidden"
      style={{
        aspectRatio: '3 / 4',
        filter: timeConfig.roomFilter,
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1.5 }}
    >
      {/* Room background — warm walls */}
      <div
        className="absolute inset-0"
        style={{
          background: 'linear-gradient(180deg, hsl(30 20% 18%) 0%, hsl(25 18% 12%) 100%)',
        }}
      />

      {/* Warm light source from upper right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse at 65% 25%, rgba(255,220,180,0.15) 0%, transparent 60%)',
        }}
      />

      {/* Wooden floor */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{
          height: '35%',
          background: `
            repeating-linear-gradient(
              90deg,
              hsl(25 30% 16%) 0px,
              hsl(28 25% 18%) 60px,
              hsl(25 30% 16%) 62px
            )
          `,
          borderTop: '1px solid hsl(25 20% 22%)',
        }}
      />

      {/* Soft rug under pet */}
      <div
        className="absolute left-1/2 -translate-x-1/2"
        style={{
          bottom: '28%',
          width: '60%',
          height: '12%',
          background: 'radial-gradient(ellipse, hsl(320 30% 25% / 0.4) 0%, transparent 70%)',
          borderRadius: '50%',
        }}
      />

      {/* Window */}
      <div
        className="absolute rounded-lg overflow-hidden border"
        style={{
          top: '6%',
          right: '10%',
          width: '30%',
          height: '22%',
          borderColor: 'hsl(30 20% 25%)',
          borderWidth: '3px',
        }}
      >
        <div
          className="w-full h-full flex items-center justify-center text-2xl"
          style={{ background: timeConfig.skyGradient }}
        >
          {timeConfig.windowIcon}
        </div>
        {/* Window panes */}
        <div className="absolute inset-0 flex">
          <div className="flex-1 border-r" style={{ borderColor: 'hsl(30 20% 25%)' }} />
          <div className="flex-1" />
        </div>
        <div className="absolute inset-0 flex flex-col">
          <div className="flex-1 border-b" style={{ borderColor: 'hsl(30 20% 25%)' }} />
          <div className="flex-1" />
        </div>
      </div>

      {/* Paper lamp — warm light */}
      <div className="absolute" style={{ top: '5%', left: '12%' }}>
        <div
          className="w-8 h-10 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(255,220,170,0.8) 30%, rgba(255,200,130,0.3) 70%, transparent)',
            boxShadow: '0 4px 30px rgba(255,200,130,0.25)',
          }}
        />
        <div className="w-px h-4 mx-auto" style={{ background: 'hsl(30 20% 30%)' }} />
      </div>

      {/* Plants */}
      <div className="absolute text-xl" style={{ bottom: '36%', left: '6%' }}>🌿</div>
      <div className="absolute text-lg" style={{ bottom: '36%', right: '8%' }}>🪴</div>

      {/* Late night blanket */}
      {timeOfDay === 'late_night' && (
        <motion.div
          className="absolute text-2xl"
          style={{ bottom: '30%', left: '50%', transform: 'translateX(-50%)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.7 }}
          transition={{ delay: 1, duration: 1 }}
        >
          🧣
        </motion.div>
      )}

      {/* Stars for late night */}
      {timeOfDay === 'late_night' && (
        <div className="absolute" style={{ top: '8%', right: '12%' }}>
          {[0, 1, 2].map(i => (
            <motion.div
              key={i}
              className="absolute w-1 h-1 rounded-full bg-white/60"
              style={{
                top: `${i * 12}px`,
                left: `${i * 18 + 5}px`,
              }}
              animate={{ opacity: [0.3, 0.8, 0.3] }}
              transition={{ duration: 2 + i * 0.5, repeat: Infinity, delay: i * 0.8 }}
            />
          ))}
        </div>
      )}

      {/* Pet centered in the room */}
      <div className="absolute left-1/2 -translate-x-1/2" style={{ top: '30%' }}>
        <PetAvatar
          species={pet.species}
          emoji={pet.emoji}
          rarity={pet.rarity}
          size={140}
        />
      </div>

      {/* Pet name display */}
      {pet.name && (
        <motion.p
          className="absolute left-1/2 -translate-x-1/2 font-display text-sm tracking-widest"
          style={{
            top: '22%',
            color: 'hsl(30 30% 80%)',
            textShadow: '0 0 12px rgba(255,200,130,0.3)',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1, duration: 1 }}
        >
          {pet.name}
        </motion.p>
      )}

      {/* Paper texture overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100' height='100' filter='url(%23n)' opacity='0.015'/%3E%3C/svg%3E")`,
          opacity: 0.6,
        }}
      />
    </motion.div>
  );
}
