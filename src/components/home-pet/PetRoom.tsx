import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import PetAvatar from './PetAvatar';
import type { HomePetState, PetStage } from './useHomePet';

interface PetRoomProps {
  pet: HomePetState;
  activeItemAnim: string | null;
  onStatTap: (stat: 'nourishment' | 'cleanliness' | 'happiness' | 'rest') => void;
}

type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

function getTimeOfDay(): TimeOfDay {
  const h = new Date().getHours();
  if (h >= 6 && h < 12) return 'morning';
  if (h < 18) return 'afternoon';
  if (h < 22) return 'evening';
  return 'night';
}

const TIME_CONFIG: Record<TimeOfDay, {
  skyGradient: string;
  roomLight: string;
  buildingColor: string;
  windowGlow: string;
}> = {
  morning: {
    skyGradient: 'linear-gradient(180deg, #87CEEB 0%, #FFF8DC 60%, #FFE4B5 100%)',
    roomLight: 'rgba(255,240,220,0.12)',
    buildingColor: 'hsl(220 15% 30%)',
    windowGlow: 'rgba(255,200,100,0.3)',
  },
  afternoon: {
    skyGradient: 'linear-gradient(180deg, #4A90D9 0%, #87CEEB 60%, #B0D4F1 100%)',
    roomLight: 'rgba(255,255,255,0.06)',
    buildingColor: 'hsl(220 15% 35%)',
    windowGlow: 'rgba(255,255,255,0.15)',
  },
  evening: {
    skyGradient: 'linear-gradient(180deg, #1a0a3e 0%, #FF6B6B 40%, #FFD93D 80%, #FF8C42 100%)',
    roomLight: 'rgba(255,160,100,0.1)',
    buildingColor: 'hsl(220 20% 18%)',
    windowGlow: 'rgba(255,180,50,0.5)',
  },
  night: {
    skyGradient: 'linear-gradient(180deg, #0a0a2e 0%, #1a1a4e 50%, #2d2d5e 100%)',
    roomLight: 'rgba(100,120,255,0.04)',
    buildingColor: 'hsl(220 25% 12%)',
    windowGlow: 'rgba(255,200,80,0.6)',
  },
};

const STAT_RING_META = [
  { key: 'nourishment' as const, emoji: '🍜', label: 'Feed', color: 'hsl(25 80% 55%)' },
  { key: 'happiness' as const, emoji: '⚽', label: 'Play', color: 'hsl(45 80% 55%)' },
  { key: 'cleanliness' as const, emoji: '🧼', label: 'Bathe', color: 'hsl(195 70% 55%)' },
  { key: 'rest' as const, emoji: '💤', label: 'Rest', color: 'hsl(270 50% 60%)' },
];

function StatRing({ value, emoji, color, onTap, label }: {
  value: number; emoji: string; color: string; onTap: () => void; label: string;
}) {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, value));
  const offset = circumference - (pct / 100) * circumference;
  const ringColor = pct < 25 ? 'hsl(0 70% 55%)' : pct < 50 ? 'hsl(45 80% 55%)' : color;

  return (
    <motion.button
      whileTap={{ scale: 0.9 }}
      onClick={onTap}
      className="flex flex-col items-center gap-0.5 cursor-pointer"
      title={label}
    >
      <svg width="68" height="68" viewBox="0 0 68 68">
        <circle cx="34" cy="34" r={radius} fill="none" stroke="hsl(220 15% 15%)" strokeWidth="5" />
        <circle
          cx="34" cy="34" r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 34 34)"
          style={{
            transition: 'stroke-dashoffset 0.8s ease, stroke 0.3s',
            filter: `drop-shadow(0 0 3px ${ringColor})`,
          }}
        />
        <text x="34" y="38" textAnchor="middle" fontSize="20">{emoji}</text>
      </svg>
      <span className="text-[9px] font-mono text-muted-foreground/70">{Math.round(pct)}%</span>
    </motion.button>
  );
}

// Cityscape buildings for window
function CityBuildings({ color }: { color: string }) {
  return (
    <div className="absolute bottom-0 left-0 right-0 flex items-end gap-px justify-center">
      {[18, 30, 22, 35, 15, 28, 20, 32, 16, 25].map((h, i) => (
        <div
          key={i}
          style={{
            width: `${8 + (i % 3) * 2}%`,
            height: `${h}%`,
            background: color,
            borderRadius: '1px 1px 0 0',
          }}
        >
          {/* Tiny windows */}
          <div className="grid grid-cols-2 gap-px p-px pt-1">
            {Array.from({ length: Math.floor(h / 8) }).map((_, j) => (
              <div
                key={j}
                className="w-1 h-1 rounded-[0.5px]"
                style={{ background: Math.random() > 0.4 ? 'rgba(255,200,80,0.5)' : 'rgba(255,255,255,0.05)' }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// Item animations overlay
function ItemAnimation({ type }: { type: string }) {
  if (type === 'food') {
    return (
      <motion.div
        className="absolute text-3xl z-20"
        style={{ bottom: '32%', left: '50%' }}
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -10, opacity: 0 }}
        transition={{ duration: 0.5 }}
      >
        🍜
      </motion.div>
    );
  }
  if (type === 'bath') {
    return (
      <>
        {[0, 1, 2, 3, 4].map(i => (
          <motion.div
            key={i}
            className="absolute text-lg z-20"
            style={{ bottom: `${30 + i * 5}%`, left: `${35 + i * 7}%` }}
            initial={{ y: 0, opacity: 0 }}
            animate={{ y: -30 - i * 10, opacity: [0, 1, 0] }}
            transition={{ duration: 2, delay: i * 0.2 }}
          >
            🫧
          </motion.div>
        ))}
      </>
    );
  }
  if (type === 'sleep') {
    return (
      <>
        {['Z', 'z', 'Z'].map((z, i) => (
          <motion.span
            key={i}
            className="absolute font-display text-muted-foreground/60 z-20"
            style={{
              top: `${25 - i * 4}%`,
              left: `${54 + i * 3}%`,
              fontSize: `${14 + i * 4}px`,
            }}
            initial={{ opacity: 0, y: 0 }}
            animate={{ opacity: [0, 0.8, 0], y: -20 }}
            transition={{ duration: 2, delay: i * 0.5, repeat: Infinity }}
          >
            {z}
          </motion.span>
        ))}
      </>
    );
  }
  if (type === 'play') {
    return (
      <motion.div
        className="absolute text-2xl z-20"
        style={{ bottom: '34%' }}
        initial={{ left: '25%' }}
        animate={{ left: ['25%', '65%', '25%'] }}
        transition={{ duration: 2, repeat: 1, ease: 'easeInOut' }}
      >
        ⚽
      </motion.div>
    );
  }
  return null;
}

// Dormant state — cocoon/sleeping static display
function DormantView({ pet }: { pet: HomePetState }) {
  return (
    <div className="absolute left-1/2 -translate-x-1/2" style={{ top: '35%' }}>
      <motion.div
        className="relative flex items-center justify-center"
        style={{ width: 120, height: 120 }}
      >
        <motion.span
          className="text-6xl"
          style={{ filter: 'grayscale(0.8) brightness(0.6)' }}
          animate={{ scale: [1, 1.02, 1] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        >
          {pet.emoji}
        </motion.span>
        {/* Sleeping ZZZ */}
        <motion.span
          className="absolute -top-3 right-0 text-sm text-muted-foreground/40"
          animate={{ opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 3, repeat: Infinity }}
        >
          💤
        </motion.span>
      </motion.div>
      <p className="text-center text-[10px] text-muted-foreground/50 font-display tracking-widest mt-2">
        DORMANT — Play 3 games to awaken
      </p>
    </div>
  );
}

// Hibernation state
function HibernationView({ pet, onWake }: { pet: HomePetState; onWake: () => void }) {
  return (
    <div className="absolute left-1/2 -translate-x-1/2" style={{ top: '30%' }}>
      <motion.div
        className="relative flex items-center justify-center"
        style={{ width: 140, height: 140 }}
      >
        <motion.div
          className="text-7xl"
          animate={{ scale: [1, 1.03, 1], rotate: [0, 1, -1, 0] }}
          transition={{ duration: 6, repeat: Infinity }}
        >
          🥚
        </motion.div>
        <motion.span
          className="absolute bottom-0 text-xs text-muted-foreground/50"
          animate={{ opacity: [0.3, 0.7, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          ✨
        </motion.span>
      </motion.div>
      <p className="text-center text-[10px] text-muted-foreground/50 font-display tracking-widest mt-2">
        HIBERNATING
      </p>
      <motion.button
        className="mt-3 mx-auto block px-4 py-1.5 rounded-full text-[10px] font-display tracking-widest bg-primary/10 text-primary border border-primary/20"
        whileTap={{ scale: 0.95 }}
        onClick={onWake}
      >
        WAKE UP
      </motion.button>
    </div>
  );
}

export default function PetRoom({ pet, activeItemAnim, onStatTap }: PetRoomProps) {
  const timeOfDay = useMemo(() => getTimeOfDay(), []);
  const tc = TIME_CONFIG[timeOfDay];

  const isHibernating = !!pet.hibernationStart;
  const isDormant = pet.stage === 'dormant';
  const showStats = !isDormant && !isHibernating;

  // Mood lighting — cooler when stats are low
  const avgStat = (pet.nourishmentValue + pet.happinessValue + pet.cleanlinessValue + pet.restValue) / 4;
  const statHealthFilter = avgStat < 30 ? 'brightness(0.85) saturate(0.7)' : avgStat < 60 ? 'brightness(0.95)' : '';

  return (
    <motion.div
      className="relative w-full max-w-md mx-auto rounded-2xl overflow-hidden"
      style={{ aspectRatio: '3 / 4', filter: statHealthFilter }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1.5 }}
    >
      {/* Room walls — warm Korean interior */}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(180deg, hsl(30 15% 16%) 0%, hsl(25 12% 12%) 100%)' }}
      />

      {/* Warm ambient light */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: `radial-gradient(ellipse at 55% 30%, ${tc.roomLight}, transparent 65%)` }}
      />

      {/* Large window with Asian city skyline */}
      <div
        className="absolute rounded-lg overflow-hidden"
        style={{
          top: '4%', left: '15%', right: '15%', height: '28%',
          border: '3px solid hsl(30 15% 22%)',
        }}
      >
        {/* Sky */}
        <div className="w-full h-full relative" style={{ background: tc.skyGradient }}>
          <CityBuildings color={tc.buildingColor} />
          {timeOfDay === 'night' && (
            <>
              {[0, 1, 2, 3, 4].map(i => (
                <motion.div
                  key={i}
                  className="absolute w-1 h-1 rounded-full bg-white/60"
                  style={{ top: `${10 + i * 8}%`, left: `${15 + i * 18}%` }}
                  animate={{ opacity: [0.3, 0.9, 0.3] }}
                  transition={{ duration: 2 + i * 0.3, repeat: Infinity, delay: i * 0.4 }}
                />
              ))}
            </>
          )}
        </div>
        {/* Window frame cross */}
        <div className="absolute inset-0 flex">
          <div className="flex-1 border-r" style={{ borderColor: 'hsl(30 15% 22%)' }} />
          <div className="flex-1" />
        </div>
        <div className="absolute inset-0 flex flex-col">
          <div className="flex-1 border-b" style={{ borderColor: 'hsl(30 15% 22%)' }} />
          <div className="flex-1" />
        </div>
      </div>

      {/* Windowsill */}
      <div
        className="absolute left-[12%] right-[12%]"
        style={{
          top: '32%', height: '2.5%',
          background: 'linear-gradient(180deg, hsl(25 20% 22%) 0%, hsl(25 15% 18%) 100%)',
          borderRadius: '0 0 2px 2px',
        }}
      />

      {/* Wooden floor */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{
          height: '30%',
          background: `repeating-linear-gradient(90deg, hsl(25 25% 15%) 0px, hsl(28 20% 17%) 50px, hsl(25 25% 15%) 52px)`,
          borderTop: '1px solid hsl(25 15% 20%)',
        }}
      />

      {/* Small rug */}
      <div
        className="absolute left-1/2 -translate-x-1/2"
        style={{
          bottom: '24%', width: '55%', height: '10%',
          background: 'radial-gradient(ellipse, hsl(0 30% 25% / 0.3) 0%, transparent 70%)',
          borderRadius: '50%',
        }}
      />

      {/* Paper lamp */}
      <div className="absolute" style={{ top: '5%', left: '8%' }}>
        <div
          className="w-7 h-9 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(255,220,170,0.7) 30%, rgba(255,200,130,0.2) 70%, transparent)',
            boxShadow: '0 4px 24px rgba(255,200,130,0.2)',
          }}
        />
        <div className="w-px h-3 mx-auto" style={{ background: 'hsl(30 20% 30%)' }} />
      </div>

      {/* Props — unlocked by stage */}
      <div className="absolute text-sm" style={{ bottom: '31%', left: '5%' }}>🌿</div>
      <div className="absolute text-sm" style={{ bottom: '31%', right: '7%' }}>🪴</div>

      {/* Playful+ stage: small arcade cabinet */}
      {(pet.stage === 'playful' || pet.stage === 'bonded') && (
        <div className="absolute text-lg" style={{ bottom: '31%', right: '14%' }}>🕹️</div>
      )}

      {/* Bonded stage: tea set */}
      {pet.stage === 'bonded' && (
        <div className="absolute text-sm" style={{ bottom: '31%', left: '15%' }}>🍵</div>
      )}

      {/* Item animation overlay */}
      <AnimatePresence>
        {activeItemAnim && <ItemAnimation type={activeItemAnim} />}
      </AnimatePresence>

      {/* Pet display based on stage */}
      {isHibernating ? (
        <HibernationView pet={pet} onWake={() => {}} />
      ) : isDormant ? (
        <DormantView pet={pet} />
      ) : (
        <div className="absolute left-1/2 -translate-x-1/2" style={{ top: '34%' }}>
          <PetAvatar species={pet.species} emoji={pet.emoji} rarity={pet.rarity} size={120} />
        </div>
      )}

      {/* Pet name */}
      {pet.name && !isDormant && !isHibernating && (
        <motion.p
          className="absolute left-1/2 -translate-x-1/2 font-display text-xs tracking-widest"
          style={{ top: '26%', color: 'hsl(30 30% 75%)', textShadow: '0 0 10px rgba(255,200,130,0.2)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          {pet.name}
        </motion.p>
      )}

      {/* Stage badge */}
      {!isDormant && !isHibernating && (
        <div
          className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[8px] font-display tracking-widest border"
          style={{
            background: 'hsl(30 15% 14% / 0.8)',
            borderColor: 'hsl(30 20% 25%)',
            color: 'hsl(30 30% 65%)',
          }}
        >
          {pet.stage.toUpperCase()}
          {pet.dominantMood && (
            <span className="ml-1 opacity-60">• {pet.dominantMood.toUpperCase()}</span>
          )}
        </div>
      )}

      {/* Stat rings — only when awake+ */}
      {showStats && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-2">
          {STAT_RING_META.map(sm => {
            const valMap: Record<string, number> = {
              nourishment: pet.nourishmentValue,
              happiness: pet.happinessValue,
              cleanliness: pet.cleanlinessValue,
              rest: pet.restValue,
            };
            return (
              <StatRing
                key={sm.key}
                value={valMap[sm.key]}
                emoji={sm.emoji}
                color={sm.color}
                label={sm.label}
                onTap={() => onStatTap(sm.key)}
              />
            );
          })}
        </div>
      )}

      {/* Paper texture overlay */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='100' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='0.8' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100' height='100' filter='url(%23n)' opacity='0.015'/%3E%3C/svg%3E")`,
          opacity: 0.5,
        }}
      />
    </motion.div>
  );
}
