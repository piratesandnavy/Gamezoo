import { useState, useCallback, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById } from '@/lib/pixel-animals';
import CyberPedestal from './CyberPedestal';
import PetEmotionRig from './PetEmotionRig';
import { getExpression, EXPRESSIONS, type ExpressionInput } from './pet-expression';
import { MOOD_VISUALS, type MoodKey } from './mood-config';
import { playPetChirp } from '@/lib/game-sounds';
import PetCosmeticLayer from './PetCosmeticLayer';
import { PET_BACKDROPS, PET_AURAS, type PetLook } from './pet-cosmetics';
import CelestialWyrm from './CelestialWyrm';
import DragonTraitLayer from './DragonTraitLayer';
import PixelEgg from './PixelEgg';

interface PetShowcasePodProps {
  species: string;
  rarity: string;
  mood: string | null;
  stats: Omit<ExpressionInput, 'mood'>;
  /** Rendered sprite size in px (multiple of 32 keeps pixels crisp) */
  size?: number;
  /** Floating tokens pushed in by the parent, e.g. "+40 🍎" */
  floatToken?: { id: number; label: string } | null;
  /** Equipped pixel accessories */
  look?: PetLook;
  /** Dragon ascension: Celestial Wyrm coils behind the pet at ~2.6× size */
  ascended?: boolean;
  /** Lost last duel — shows pixel bandages, scratches, droopy bob */
  wounded?: boolean;
  /** Dragon DNA 0–100: horns, slit eyes, spines, wings slot in as it climbs */
  dragonProgress?: number;
  /** Compact faceoff rows: no pedestal, aura or expression pill */
  minimal?: boolean;
  /** Sponge tapped after an accident — parent restores cleanliness */
  onWash?: () => void;
}

/**
 * Cyber-Tamagotchi Showcase — the pet on a neon isometric pedestal with
 * a procedural emotion overlay and spring-physics tap reactions.
 */
export default function PetShowcasePod({
  species, rarity, mood, stats, size = 128, floatToken = null, look, ascended = false, wounded = false, dragonProgress = 0, minimal = false, onWash,
}: PetShowcasePodProps) {
  const sprite = getAnimalById(species) ?? null;
  const [tickled, setTickled] = useState(false);
  const [puddle, setPuddle] = useState(0); // 0..1 puddle size
  const [washing, setWashing] = useState(false);
  const soiled = puddle > 0 && !tickled;
  const baseExpression = getExpression({ ...stats, mood });
  const expression = tickled ? EXPRESSIONS.giggling : soiled ? EXPRESSIONS.grubby : baseExpression;
  const vis = mood && MOOD_VISUALS[mood as MoodKey] ? MOOD_VISUALS[mood as MoodKey] : null;
  const [hopping, setHopping] = useState(false);
  const hopTimer = useRef<ReturnType<typeof setTimeout>>();
  const tickleStart = useRef<number | null>(null);
  const tapTimes = useRef<number[]>([]);
  const tickleTimer = useRef<ReturnType<typeof setTimeout>>();

  const scale = Math.max(2, Math.round(size / 32));
  const rendered = 32 * scale;
  const wearingGlasses = look?.pet_face === 'shades' || look?.pet_face === 'cyber_goggles';

  const [rippleKey, setRippleKey] = useState(0);
  const poke = useCallback(() => {
    playPetChirp();
    navigator.vibrate?.(20);
    setRippleKey((k) => k + 1);
    const now = Date.now();
    tapTimes.current = [...tapTimes.current.filter((t) => now - t < 1500), now];
    if (tapTimes.current.length >= 4) {
      if (tickleStart.current === null) tickleStart.current = now;
      setTickled(true);
      navigator.vibrate?.([15, 30, 15]);
      clearTimeout(tickleTimer.current);
      // Keep giggling while taps keep coming; stop shortly after they end.
      tickleTimer.current = setTimeout(() => { setTickled(false); tapTimes.current = []; tickleStart.current = null; }, 900);
      return;
    }
    setHopping(true);
    clearTimeout(hopTimer.current);
    hopTimer.current = setTimeout(() => setHopping(false), 520);
  }, []);

  // Tickled on its back long enough → an accident puddle slowly spreads, freezing when tickling stops.
  useEffect(() => {
    if (!tickled || minimal) return;
    const id = setInterval(() => {
      if (tickleStart.current !== null && Date.now() - tickleStart.current > PEE_AFTER_MS) {
        setPuddle((p) => Math.min(1, p + 0.025));
      }
    }, 100);
    return () => clearInterval(id);
  }, [tickled, minimal]);

  // Each sponge tap scrubs away a third of the puddle; the final tap bursts bubbles and restores cleanliness.
  const wash = useCallback(() => {
    navigator.vibrate?.([10, 20, 10]);
    playPetChirp();
    setPuddle((p) => {
      const next = p - 1 / 3;
      if (next <= 0.01) {
        setWashing(true);
        setTimeout(() => setWashing(false), 650);
        onWash?.();
        return 0;
      }
      return next;
    });
  }, [onWash]);

  useEffect(() => () => {
    clearTimeout(tickleTimer.current);
    clearTimeout(hopTimer.current);
  }, []);

  return (
    <div className="relative flex select-none flex-col items-center justify-end">
      {/* Equipped stage backdrop */}
      {!minimal && look?.pet_backdrop && PET_BACKDROPS[look.pet_backdrop] && (() => {
        const bd = PET_BACKDROPS[look.pet_backdrop!];
        return (
          <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 overflow-hidden rounded-3xl"
            style={{ width: rendered * 1.5, height: rendered * 1.15, background: bd.background }}>
            {bd.particle && [0, 1, 2, 3, 4, 5].map((i) => (
              <motion.span key={i} className="absolute text-xs text-foreground/60"
                style={{ left: `${8 + i * 16}%` }}
                initial={{ y: -12 }} animate={{ y: rendered * 1.2 }}
                transition={{ duration: 4 + (i % 3), repeat: Infinity, delay: i * 0.6, ease: 'linear' }}>
                {bd.particle}
              </motion.span>
            ))}
          </div>
        );
      })()}
      {/* Equipped aura: particles orbit the pet */}
      {!minimal && look?.pet_aura && PET_AURAS[look.pet_aura] && (() => {
        const au = PET_AURAS[look.pet_aura!];
        return (
          <motion.div className="pointer-events-none absolute left-1/2 top-2 z-[15] -translate-x-1/2"
            style={{ width: rendered, height: rendered }}
            animate={{ rotate: 360 }} transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const ang = (i / 6) * Math.PI * 2;
              return (
                <span key={i} className="absolute text-sm"
                  style={{ left: `${50 + Math.cos(ang) * 48}%`, top: `${50 + Math.sin(ang) * 48}%`, color: au.color, textShadow: `0 0 8px ${au.color}`, transform: 'translate(-50%,-50%)' }}>
                  {au.particle}
                </span>
              );
            })}
          </motion.div>
        );
      })()}
      {/* Mood aura — hidden on minimal faceoff rows */}
      {vis && !minimal && (
        <div
          className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded-full blur-2xl"
          style={{ width: rendered, height: rendered, background: vis.auraColor }}
        />
      )}

      {/* Sprite + rig — feet rest just above the pedestal ring, not sunk into it. */}
      <div className={`relative z-10 ${minimal ? "" : "md:translate-y-8"}`}>
        <motion.button
          type="button"
          onClick={poke}
          aria-label="Poke your pet"
          className="relative cursor-pointer bg-transparent"
          style={{ width: rendered, height: rendered }}
          animate={
            tickled
              ? { rotate: 180, x: [0, -5, 5, -5, 5, 0], y: 0 }
              : hopping
              ? { rotate: 0, x: 0, y: [-0, -18, 0], scaleY: [1, 1.18, 0.86, 1], scaleX: [1, 0.88, 1.12, 1] }
              : wounded
              ? { rotate: [-4, 3, -4], x: 0, y: [0, 3, 0] }
              : { rotate: 0, x: 0, y: [0, -expression.bobDistance, 0] }
          }
          transition={
            tickled
              ? { rotate: { type: 'spring', stiffness: 260, damping: 14 }, x: { duration: 0.5, repeat: Infinity } }
              : hopping
              ? { duration: 0.5, ease: 'easeOut', x: { duration: 0.2 } }
              : { duration: expression.bobDuration, repeat: Infinity, ease: 'easeInOut', x: { duration: 0.2, repeat: 0 }, rotate: { duration: 0.3 } }
          }
        >
          {!ascended && <DragonTraitLayer sprite={sprite} size={rendered} progress={dragonProgress} layer="back" suppressEyes={wearingGlasses} />}
          {ascended ? (
            <CelestialWyrm sprite={sprite} size={rendered} rippleKey={rippleKey} />
          ) : sprite ? (
            <PixelAnimal sprite={sprite} scale={scale} mood={mood ?? undefined} />
          ) : (
            <PixelEgg size={rendered} />
          )}
          {!ascended && look && sprite && <PetCosmeticLayer sprite={sprite} scale={scale} look={look} />}
          {!ascended && <PetEmotionRig sprite={sprite} size={rendered} expression={expression} />}
          {!ascended && <DragonTraitLayer sprite={sprite} size={rendered} progress={dragonProgress} layer="front" suppressEyes={wearingGlasses} />}
          {!ascended && wounded && sprite && <BattleWounds size={rendered} />}
        </motion.button>
      </div>

      {/* Accident puddle on the pedestal + contextual sponge */}
      {!minimal && puddle > 0 && (
        <div className="pointer-events-none absolute inset-x-0 z-[5] flex justify-center" style={{ bottom: rendered * 0.12 + 18 }}>
          <motion.div
            className="rounded-[50%]"
            animate={{ width: rendered * (0.25 + puddle * 0.75), height: rendered * (0.06 + puddle * 0.14), opacity: washing ? 0 : 0.85 }}
            transition={{ duration: washing ? 0.6 : 0.15 }}
            style={{
              background: 'radial-gradient(ellipse at 40% 40%, hsl(55 100% 75% / 0.95), hsl(48 100% 50% / 0.7) 60%, hsl(45 100% 45% / 0.25))',
              boxShadow: '0 0 14px hsl(50 100% 55% / 0.45)',
            }}
          />
        </div>
      )}
      <AnimatePresence>
        {!minimal && soiled && !washing && (
          <motion.button
            type="button"
            onClick={wash}
            aria-label="Wash your pet"
            initial={{ opacity: 0, scale: 0.4, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: [0, -5, 0] }}
            exit={{ opacity: 0, scale: 1.6 }}
            transition={{ y: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' } }}
            className="absolute z-30 flex h-10 w-10 items-center justify-center rounded-full border border-primary/40 bg-card/80 text-xl shadow-[0_0_14px_hsl(var(--primary)/0.4)] backdrop-blur-sm"
            style={{ bottom: rendered * 0.12 + 10, right: '8%' }}
          >
            🧽
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {washing && [0, 1, 2, 3, 4, 5].map((i) => (
          <motion.span
            key={`bub-${i}`}
            className="pointer-events-none absolute z-30 rounded-full border border-primary/70 bg-primary/10"
            style={{ width: 8 + (i % 3) * 5, height: 8 + (i % 3) * 5, bottom: rendered * 0.15 + 20, left: `${30 + i * 8}%` }}
            initial={{ opacity: 0, y: 0, scale: 0.4 }}
            animate={{ opacity: [0, 1, 0], y: -40 - i * 8, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, delay: i * 0.05 }}
          />
        ))}
      </AnimatePresence>

      {/* Floating reward token */}
      <AnimatePresence>
        {floatToken && (
          <motion.span
            key={floatToken.id}
            initial={{ opacity: 0, y: 0, scale: 0.8 }}
            animate={{ opacity: 1, y: -46, scale: 1 }}
            exit={{ opacity: 0, y: -70 }}
            transition={{ duration: 0.9 }}
            className="pointer-events-none absolute bottom-16 z-20 font-display text-xs tracking-widest text-neon-yellow"
          >
            {floatToken.label}
          </motion.span>
        )}
      </AnimatePresence>

      {/* Pedestal + expression pill — skipped on minimal faceoff rows */}
      {!minimal && (
        <>
          <div className="-mt-3">
            <CyberPedestal mood={mood} width={rendered * 1.15} intensity={rarity === 'legendary' ? 1.4 : 1} />
          </div>

          {/* Expression chip — nameplate on the ring, just under the pet so hats never cover it */}
          <div className="relative z-20 -mt-5 rounded-full border border-primary/30 bg-card/90 px-2.5 py-0.5 backdrop-blur-sm">
            <span className="font-display text-[10px] tracking-widest text-primary">{expression.face}</span>
          </div>
        </>
      )}
    </div>
  );
}

/** How long the pet must be tickled before the accident starts. */
const PEE_AFTER_MS = 4000;

/** Crisp pixel bandages + neon scratch marks drawn over a wounded pet. */
function BattleWounds({ size }: { size: number }) {
  return (
    <svg
      aria-label="Battle wounded"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className="pointer-events-none absolute inset-0 z-30 drop-shadow-[0_1px_0_hsl(var(--background))]"
    >
      {/* Head bandage strip, tilted */}
      <g transform="rotate(-18 16 9)">
        <rect x="9" y="7" width="14" height="3" fill="hsl(var(--foreground))" opacity="0.92" />
        <rect x="9" y="7" width="14" height="1" fill="hsl(var(--muted-foreground))" opacity="0.5" />
        <rect x="14" y="7" width="1" height="3" fill="hsl(var(--destructive))" />
        <rect x="16" y="7" width="1" height="3" fill="hsl(var(--destructive))" />
      </g>
      {/* Cross plaster on the body */}
      <g transform="rotate(20 22 21)">
        <rect x="19" y="20" width="6" height="2" fill="hsl(var(--foreground))" opacity="0.9" />
        <rect x="21" y="18" width="2" height="6" fill="hsl(var(--foreground))" opacity="0.9" />
      </g>
      {/* Neon scratches */}
      <g fill="hsl(var(--secondary))">
        <rect x="8" y="17" width="1" height="1" /><rect x="9" y="18" width="1" height="1" /><rect x="10" y="19" width="1" height="1" /><rect x="11" y="20" width="1" height="1" />
        <rect x="10" y="16" width="1" height="1" /><rect x="11" y="17" width="1" height="1" /><rect x="12" y="18" width="1" height="1" />
      </g>
    </svg>
  );
}
