import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Share2, Eye } from 'lucide-react';

export interface MoodLogEntry {
  mood: string;
  at: string;
}

interface MoodRecapToastProps {
  /** Most recent moods, oldest → newest. */
  recap: MoodLogEntry[];
  petName: string;
  /** Replay the rare-mood overlay if the most recent entry was rare. */
  onSeeIt?: () => void;
  /** Share the most recent mood as a sticker. */
  onShare?: () => void;
}

const RARE_MOODS = new Set(['dreamy', 'playful_frenzy', 'zen', 'mischievous']);

export default function MoodRecapToast({ recap, petName, onSeeIt, onShare }: MoodRecapToastProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (recap.length >= 2) setOpen(true);
  }, [recap.length]);

  if (!open || recap.length < 2) return null;

  // Show last 3 unique mood transitions
  const trail = recap.slice(-3).map(r => r.mood).join(' → ');
  const last = recap[recap.length - 1]?.mood;
  const isRare = last ? RARE_MOODS.has(last) : false;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.95 }}
          className="rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 flex items-center gap-2 flex-wrap"
        >
          <span className="text-base shrink-0">💭</span>
          <p className="text-[10px] font-display tracking-wider text-foreground flex-1 min-w-0 leading-snug">
            <span className="text-muted-foreground">While you were gone… </span>
            <span className="text-primary font-bold">{petName}</span>
            {' '}shifted{' '}
            <span className="text-foreground">{trail}</span>
            {isRare && <span className="ml-1 text-neon-yellow">✨</span>}
          </p>
          <div className="flex items-center gap-1 shrink-0">
            {isRare && onSeeIt && (
              <button
                onClick={() => { onSeeIt(); setOpen(false); }}
                className="text-[9px] font-display tracking-widest uppercase text-primary bg-primary/20 hover:bg-primary/30 px-2 py-1 rounded transition-colors flex items-center gap-1"
              >
                <Eye className="w-2.5 h-2.5" /> See it
              </button>
            )}
            {onShare && (
              <button
                onClick={() => { onShare(); setOpen(false); }}
                className="text-[9px] font-display tracking-widest uppercase text-primary bg-primary/20 hover:bg-primary/30 px-2 py-1 rounded transition-colors flex items-center gap-1"
              >
                <Share2 className="w-2.5 h-2.5" /> Share
              </button>
            )}
            <button
              onClick={() => setOpen(false)}
              className="text-muted-foreground/60 hover:text-muted-foreground p-1"
              aria-label="Dismiss"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
