import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { getSpeciesConfig } from './species-config';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById } from '@/lib/pixel-animals';
import { playPetMunch, playPetPurr } from '@/lib/game-sounds';
import { fireConfetti } from '@/lib/confetti';

const DURATION = 15;
const COOLDOWN_KEY = 'gz_treat_toss_last';
const COOLDOWN_MS = 60 * 60 * 1000;
const TREATS = ['🍎', '🍖', '🐟', '🍪', '🥕', '🍓'];

interface Treat { id: number; x: number; y: number; vy: number; emoji: string; el?: HTMLSpanElement | null }

interface Props {
  open: boolean;
  onClose: () => void;
  species: string;
  petName: string;
  onReward: (caught: number) => Promise<void> | void;
  /** Optional gem sink: instantly refill food + happiness. */
  onBuyPack?: () => Promise<void> | void;
}

/** 15-second catch minigame: drag your pet to catch falling treats. */
export default function TreatToss({ open, onClose, species, petName, onReward, onBuyPack }: Props) {
  const areaRef = useRef<HTMLDivElement | null>(null);
  const petRef = useRef<HTMLDivElement | null>(null);
  const petX = useRef(0.5);
  const treats = useRef<Treat[]>([]);
  const caughtRef = useRef(0);
  const [phase, setPhase] = useState<'ready' | 'play' | 'done'>('ready');
  const [caught, setCaught] = useState(0);
  const [left, setLeft] = useState(DURATION);
  const [, force] = useState(0);
  const [rewarded, setRewarded] = useState(false);

  const last = Number(localStorage.getItem(COOLDOWN_KEY) || 0);
  const onCooldown = Date.now() - last < COOLDOWN_MS;

  useEffect(() => { if (open) { setPhase('ready'); setCaught(0); setLeft(DURATION); } }, [open]);

  useEffect(() => {
    if (phase !== 'play') return;
    let raf = 0; let prev = performance.now(); let spawnT = 0; let id = 0;
    const start = prev;
    const tick = (t: number) => {
      const dt = Math.min(0.05, (t - prev) / 1000); prev = t;
      const elapsed = (t - start) / 1000;
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = Math.max(0.35, 0.9 - elapsed * 0.035);
        treats.current.push({ id: id++, x: 0.08 + Math.random() * 0.84, y: -0.05, vy: 0.35 + elapsed * 0.03 + Math.random() * 0.15, emoji: TREATS[id % TREATS.length] });
        force((n) => n + 1);
      }
      const px = petX.current;
      let changed = false;
      treats.current = treats.current.filter((tr) => {
        tr.y += tr.vy * dt;
        if (tr.y > 0.8 && tr.y < 0.92 && Math.abs(tr.x - px) < 0.11) {
          caughtRef.current += 1; setCaught(caughtRef.current); changed = true;
          try { playPetMunch(); navigator.vibrate?.(10); } catch { /* optional */ }
          return false;
        }
        if (tr.y > 1.05) { changed = true; return false; }
        if (tr.el) tr.el.style.transform = `translate(-50%, 0) translateY(${tr.y * 100}cqh)`;
        return true;
      });
      if (changed) force((n) => n + 1);
      if (petRef.current) petRef.current.style.left = `${px * 100}%`;
      setLeft(Math.max(0, Math.ceil(DURATION - elapsed)));
      if (elapsed >= DURATION) { setPhase('done'); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'done') return;
    treats.current = [];
    const c = caughtRef.current;
    if (!onCooldown && c >= 3) {
      localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
      setRewarded(true);
      try { playPetPurr(); fireConfetti(areaRef.current ?? undefined); } catch { /* visual */ }
      void onReward(c);
    } else setRewarded(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const move = (clientX: number) => {
    const r = areaRef.current?.getBoundingClientRect();
    if (!r) return;
    petX.current = Math.max(0.06, Math.min(0.94, (clientX - r.left) / r.width));
  };

  const begin = () => { caughtRef.current = 0; setCaught(0); treats.current = []; petX.current = 0.5; setPhase('play'); };
  const emoji = getSpeciesConfig(species).emoji;
  const sprite = getAnimalById(species) ?? null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl gradient-card neon-border p-4 text-center shadow-[0_0_28px_hsl(var(--primary)/0.12)]">
        <DialogTitle className="text-center font-display text-sm tracking-widest text-primary">🍬 TREAT TOSS</DialogTitle>
        <div className="flex justify-between font-display text-[10px] tracking-widest text-muted-foreground">
          <span>CAUGHT <span className="text-foreground">{caught}</span></span>
          <span>⏱ {left}s</span>
        </div>
        <div
          ref={areaRef}
          onPointerMove={(e) => move(e.clientX)}
          onPointerDown={(e) => move(e.clientX)}
          className="relative h-[340px] touch-none select-none overflow-hidden rounded-xl border border-border/50 bg-muted/20"
          style={{ containerType: 'size' }}
        >
          {treats.current.map((tr) => (
            <span key={tr.id} ref={(el) => { tr.el = el; }} className="pointer-events-none absolute top-0 text-2xl"
              style={{ left: `${tr.x * 100}%`, transform: `translate(-50%, 0) translateY(${tr.y * 100}cqh)` }}>
              {tr.emoji}
            </span>
          ))}
          <div ref={petRef} className="pointer-events-none absolute bottom-3 -translate-x-1/2" style={{ left: '50%' }}>
            {sprite
              ? <PixelAnimal sprite={sprite} scale={2} />
              : <span className="text-5xl">{emoji}</span>}
          </div>

          {phase !== 'play' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/70 p-4 text-center backdrop-blur-sm">
              {phase === 'ready' ? (
                <>
                  <p className="text-sm text-foreground">Drag {petName} left and right to catch treats for 15 seconds.</p>
                  <p className="text-xs text-muted-foreground">
                    {onCooldown ? 'Just for fun — rewards recharge hourly.' : '3+ treats: fed 🍎 · 8+ treats: also happy ❤️'}
                  </p>
                  <Button onClick={begin} className="font-display text-[10px] tracking-widest">START</Button>
                  {onBuyPack && (
                    <Button variant="outline" onClick={() => onBuyPack()} className="font-display text-[10px] tracking-widest border-accent/50 text-accent">
                      🍱 TREAT PACK · 30 💎
                    </Button>
                  )}
                  {onBuyPack && <p className="text-[11px] text-muted-foreground">Instantly fills food and happiness.</p>}
                </>
              ) : (
                <>
                  <p className="font-display text-lg text-foreground">{caught} treats!</p>
                  <p className="text-xs text-muted-foreground">
                    {rewarded ? `${petName} is ${caught >= 8 ? 'full and happy' : 'fed'}! 🐾` : caught < 3 ? 'Catch at least 3 to feed your pet.' : 'Rewards recharge hourly.'}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={begin} className="font-display text-[10px] tracking-widest">AGAIN</Button>
                    <Button onClick={onClose} className="font-display text-[10px] tracking-widest">DONE</Button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
