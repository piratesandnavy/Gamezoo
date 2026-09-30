import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bandage, Droplets, Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PET_TRIAGE_EVENT, TRIAGE_CORES } from '@/lib/pet-mutation';

type Step = 'clean' | 'wrap' | 'infuse';
const STEPS: { id: Step; label: string; hint: string; Icon: typeof Bandage }[] = [
  { id: 'clean', label: 'CLEAN', hint: 'Rinse the scratches', Icon: Droplets },
  { id: 'wrap', label: 'WRAP', hint: 'Fresh bandages', Icon: Bandage },
  { id: 'infuse', label: 'INFUSE', hint: 'Feed the dragon cores', Icon: Flame },
];

/** Care dock for wounded pets: 3 treatments each charge a dragon core; INFUSE heals + rolls DNA. */
export default function TriageDock({ petName }: { petName: string }) {
  const [done, setDone] = useState<Step[]>([]);
  const cores = done.length;

  const treat = (s: Step) => {
    if (done.includes(s)) return;
    navigator.vibrate?.(s === 'infuse' ? [30, 40, 80] : 25);
    const next = [...done, s];
    setDone(next);
    if (s === 'infuse') {
      window.dispatchEvent(new CustomEvent(PET_TRIAGE_EVENT, { detail: { cores: next.length } }));
      setTimeout(() => setDone([]), 800);
    }
  };

  return (
    <div className="relative z-30 mx-auto mt-2 w-full max-w-sm rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-left">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-[10px] tracking-widest text-destructive">TRIAGE DOCK</p>
          <p className="text-xs leading-snug text-muted-foreground">Patch {petName} up — every treatment charges a dragon core.</p>
        </div>
        <div className="flex shrink-0 gap-1" aria-label={`${cores} of ${TRIAGE_CORES} dragon cores charged`}>
          {Array.from({ length: TRIAGE_CORES }).map((_, i) => (
            <motion.span key={i}
              className={`h-3 w-3 rotate-45 border ${i < cores ? 'border-primary bg-primary shadow-[0_0_10px_hsl(var(--primary))]' : 'border-muted-foreground/40 bg-muted'}`}
              animate={i < cores ? { scale: [1, 1.5, 1] } : { scale: 1 }} transition={{ duration: 0.35 }} />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {STEPS.map(({ id, label, hint, Icon }, idx) => {
          const isDone = done.includes(id);
          const ready = id !== 'infuse' || done.length >= 2;
          const active = !isDone && ready && (id === 'infuse' || done.length === idx || !done.includes(id));
          return (
            <Button key={id} type="button" variant="outline" disabled={isDone || !ready} onClick={() => treat(id)}
              aria-label={`${label}: ${hint}`}
              className={`h-16 min-w-0 flex-col gap-1 px-1 active:scale-95 ${id === 'infuse' && ready && !isDone
                ? 'border-primary bg-primary/15 text-primary shadow-[0_0_16px_hsl(var(--primary)/0.5)]'
                : 'border-destructive/50 bg-card/60 text-destructive'} ${active ? '' : 'opacity-60'}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="font-display text-[9px] tracking-widest">{isDone ? 'DONE' : label}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}
