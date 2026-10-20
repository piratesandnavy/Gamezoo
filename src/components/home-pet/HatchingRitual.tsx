import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import PixelEgg from './PixelEgg';
import { fireConfetti } from '@/lib/confetti';
import { playTick, playFlip, playLevelUp, playVictory, playScore, playPetChime } from '@/lib/game-sounds';

/**
 * The single hatching ritual — the player's first impression of their pet.
 * Egg (3 taps) → shell burst → one naming moment → starter kit → Enter Arena.
 * Used for the welcome gift AND for any pet that still needs a name, so the
 * player is never asked to name the same pet twice.
 */
export interface HatchingRitualProps {
  pet: ReactNode;
  defaultName: string;
  speciesLabel: string;
  rarityLabel: string;
  rarityColor: string;
  rarityIndex: number; // 0 common … 4 legendary
  onConfirmName: (name: string) => Promise<void> | void;
  onDone: () => void;
}

type Phase = 'egg' | 'burst' | 'name' | 'kit';

const FUN_NAMES = [
  'Blaze', 'Pixel', 'Chomp', 'Nova', 'Glitch', 'Mochi', 'Turbo', 'Zap', 'Biscuit',
  'Comet', 'Noodle', 'Byte', 'Sprocket', 'Wasabi', 'Ziggy', 'Rex', 'Pebble', 'Neon',
];

export default function HatchingRitual({
  pet, defaultName, speciesLabel, rarityLabel, rarityColor, rarityIndex, onConfirmName, onDone,
}: HatchingRitualProps) {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>('egg');
  const [taps, setTaps] = useState(0);
  const [name, setName] = useState(defaultName);
  const [saving, setSaving] = useState(false);

  const tapEgg = useCallback(() => {
    if (phase !== 'egg') return;
    const n = taps + 1;
    setTaps(n);
    navigator.vibrate?.(30 * n);
    playTick();
    window.dispatchEvent(new CustomEvent('game-shake', { detail: n >= 3 ? 'heavy' : 'light' }));
    if (n >= 3) {
      setTimeout(() => setPhase('burst'), 250);
    }
  }, [phase, taps]);

  useEffect(() => {
    if (phase !== 'burst') return;
    playFlip();
    const t = setTimeout(() => {
      if (rarityIndex >= 3) playVictory();
      else if (rarityIndex >= 2) playLevelUp();
      else playScore(false);
      playPetChime();
      fireConfetti();
      if (rarityIndex >= 3) setTimeout(() => fireConfetti(), 400);
    }, 200);
    const t2 = setTimeout(() => setPhase('name'), 1600);
    return () => { clearTimeout(t); clearTimeout(t2); };
  }, [phase, rarityIndex]);

  const shuffle = () => {
    const pool = FUN_NAMES.filter((n) => n !== name);
    setName(pool[Math.floor(Math.random() * pool.length)]);
  };

  const confirm = async () => {
    const final = name.trim() || defaultName;
    setSaving(true);
    try { await onConfirmName(final); } catch { /* non-blocking */ }
    setName(final);
    setSaving(false);
    setPhase('kit');
    playLevelUp();
  };

  const enterArena = () => {
    onDone();
    navigate('/');
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 50);
  };

  const crackScale = 1 + taps * 0.06;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] px-4 bg-background/90 backdrop-blur-md"
    >
      <motion.div
        className="pointer-events-none absolute left-1/2 top-[30vh] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ width: 420, height: 420, background: `radial-gradient(circle, ${rarityColor}55, transparent 70%)` }}
        animate={{ scale: phase === 'egg' ? [0.8, 0.9 + taps * 0.1, 0.8] : 1.3, opacity: phase === 'egg' ? 0.5 : 0.8 }}
        transition={{ duration: 1.6, repeat: phase === 'egg' ? Infinity : 0 }}
      />

      <div className="relative z-10 w-full max-w-sm flex flex-col items-center text-center gap-4">
        <p className="font-display text-[10px] tracking-[0.3em] text-primary">
          {phase === 'egg' && 'SOMETHING IS STIRRING…'}
          {phase === 'burst' && 'IT\u2019S HATCHING!'}
          {phase === 'name' && 'A NEW CHAMPION'}
          {phase === 'kit' && 'BOND SEALED'}
        </p>

        <div className="relative h-44 w-44 flex items-center justify-center">
          <AnimatePresence mode="wait">
            {phase === 'egg' && (
              <motion.button
                key="egg"
                type="button"
                onClick={tapEgg}
                aria-label="Tap the egg to hatch"
                className="touch-none select-none"
                animate={{ scale: crackScale, rotate: taps ? [0, -8, 8, -4, 0] : 0 }}
                transition={{ duration: 0.35 }}
                exit={{ scale: 1.6, opacity: 0, transition: { duration: 0.25 } }}
              >
                <PixelEgg size={160} />
              </motion.button>
            )}
            {phase !== 'egg' && (
              <motion.div
                key="pet"
                initial={{ scale: 0, y: 30 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ type: 'spring', bounce: 0.5, delay: 0.15 }}
              >
                {pet}
              </motion.div>
            )}
          </AnimatePresence>
          {phase === 'burst' && Array.from({ length: 10 }).map((_, i) => {
            const a = (i / 10) * Math.PI * 2;
            return (
              <motion.span
                key={i}
                className="absolute h-3 w-3 bg-foreground/80"
                style={{ imageRendering: 'pixelated' }}
                initial={{ x: 0, y: 0, opacity: 1 }}
                animate={{ x: Math.cos(a) * 130, y: Math.sin(a) * 130, opacity: 0, rotate: 180 }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
              />
            );
          })}
        </div>

        {phase === 'egg' && (
          <div className="space-y-2">
            <p className="font-display text-lg tracking-wider text-foreground">TAP 3 TIMES TO HATCH</p>
            <div className="flex justify-center gap-2">
              {[0, 1, 2].map((i) => (
                <span key={i} className={`h-2 w-8 rounded-full ${i < taps ? 'bg-primary' : 'bg-muted'}`} />
              ))}
            </div>
          </div>
        )}

        {phase !== 'egg' && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-2">
            <span
              className="rounded-full px-3 py-0.5 font-display text-[10px] uppercase tracking-widest"
              style={{ color: rarityColor, border: `1px solid ${rarityColor}66`, background: `${rarityColor}1a` }}
            >
              {rarityLabel}
            </span>
            <span className="font-display text-xs uppercase tracking-wider text-muted-foreground">{speciesLabel}</span>
          </motion.div>
        )}

        {phase === 'name' && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full space-y-3">
            <p className="font-display text-base tracking-wider text-foreground">NAME YOUR CHAMPION</p>
            <div className="flex gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 16))}
                onKeyDown={(e) => { if (e.key === 'Enter' && !saving) confirm(); }}
                autoFocus
                maxLength={16}
                className="flex-1 rounded-xl border border-primary/40 bg-card px-4 py-3 text-center text-base text-foreground outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={shuffle}
                aria-label="Random name"
                className="w-12 rounded-xl border border-border bg-card text-xl hover:border-primary"
              >
                🎲
              </button>
            </div>
            <button
              type="button"
              onClick={confirm}
              disabled={saving}
              className="w-full h-12 rounded-xl bg-primary font-display text-sm tracking-widest text-primary-foreground disabled:opacity-60"
            >
              {saving ? 'BONDING…' : 'BOND & HATCH'}
            </button>
          </motion.div>
        )}

        {phase === 'kit' && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full space-y-3">
            <p className="font-display text-xl tracking-wider text-foreground">{name} is yours!</p>
            <div className="grid grid-cols-3 gap-2">
              {[
                ['⚡', 'FULL ENERGY'],
                ['🛡️', 'RATING 1000'],
                ['⚔️', 'DUEL LICENSE'],
              ].map(([icon, label], i) => (
                <motion.div
                  key={label}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.15 * i }}
                  className="rounded-xl border border-border bg-card p-2"
                >
                  <div className="text-xl">{icon}</div>
                  <div className="font-display text-[9px] tracking-widest text-muted-foreground">{label}</div>
                </motion.div>
              ))}
            </div>
            <p className="pt-1 font-display text-[10px] tracking-[0.25em] text-primary">HOW YOUR DRAGON GROWS</p>
            <div className="w-full space-y-2 text-left">
              {[
                ['1', 'PLAY ANY GAME', 'Every run feeds XP and energy to your dragon.'],
                ['2', 'WIN RANKED DUELS', 'Victory leaps your dragon forward with Dragon DNA.'],
                ['3', 'HEAL IN TRIAGE', 'Duel losses leave scars — patch them to forge the Wyrm.'],
              ].map(([num, title, desc], i) => (
                <motion.div
                  key={num}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.25 + i * 0.12 }}
                  className="flex items-center gap-3"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-primary/50 bg-primary/10 font-display text-sm font-bold text-primary shadow-[0_0_12px_hsl(var(--primary)/0.35)]">
                    {num}
                  </span>
                  <span className="leading-tight">
                    <span className="block font-display text-sm font-bold tracking-wider text-foreground">{title}</span>
                    <span className="block text-xs text-foreground/60">{desc}</span>
                  </span>
                </motion.div>
              ))}
            </div>
            <button
              type="button"
              onClick={enterArena}
              className="w-full h-12 rounded-xl bg-secondary font-display text-sm tracking-widest text-secondary-foreground"
            >
              ENTER ARENA 🏟️
            </button>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
}
