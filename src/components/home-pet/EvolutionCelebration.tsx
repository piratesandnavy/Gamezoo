import { AnimatePresence, motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import PetShowcasePod from './PetShowcasePod';

interface Props {
  open: boolean;
  onClose: () => void;
  petName: string;
  species: string;
  rarity: string;
  mood: string | null;
  from: string;
  to: string;
}

/** Full-screen holographic modal for a pet stage promotion. */
export default function EvolutionCelebration({ open, onClose, petName, species, rarity, mood, from, to }: Props) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/90 p-6 backdrop-blur-md"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="pointer-events-none absolute inset-0 opacity-30"
            style={{ background: 'conic-gradient(from 0deg, hsl(var(--primary)/0.5), hsl(var(--secondary)/0.5), hsl(var(--accent)/0.5), hsl(var(--primary)/0.5))', filter: 'blur(80px)' }}
            animate={{ rotate: 360 }}
            transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
          />
          <motion.div
            className="relative flex max-w-sm flex-col items-center gap-4 text-center"
            initial={{ scale: 0.7, y: 20 }} animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 14 }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-display text-[11px] tracking-[0.3em] text-primary">EVOLUTION!</p>
            <PetShowcasePod species={species} rarity={rarity} mood={mood} size={144} stats={{ nourishment: 100, happiness: 100, cleanliness: 100, rest: 100 }} />
            <h2 className="font-display text-xl text-foreground">{petName} evolved</h2>
            <p className="font-display text-xs tracking-widest text-muted-foreground">
              {from.toUpperCase()} <span className="text-primary">→</span> <span className="text-secondary">{to.toUpperCase()}</span>
            </p>
            <Button onClick={onClose} className="h-11 w-full font-display text-xs tracking-widest">AWESOME</Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
