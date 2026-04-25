import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Star, X } from "lucide-react";

interface InlineRatingPopoverProps {
  open: boolean;
  onClose: () => void;
  currentRating?: number;
  onRate: (rating: number) => void;
}

export default function InlineRatingPopover({
  open,
  onClose,
  currentRating = 0,
  onRate,
}: InlineRatingPopoverProps) {
  const [hover, setHover] = useState(0);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="relative rounded-xl gradient-card neon-border p-6 max-w-xs w-full mx-4 space-y-4 text-center"
          >
            <button
              onClick={onClose}
              className="absolute top-2 right-2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="font-display text-xs tracking-widest text-primary">RATE THIS GAME</p>
            <div className="flex items-center justify-center gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  onMouseEnter={() => setHover(s)}
                  onMouseLeave={() => setHover(0)}
                  onClick={() => {
                    onRate(s);
                    onClose();
                  }}
                  className={`h-8 w-8 cursor-pointer transition-colors ${
                    s <= (hover || currentRating)
                      ? "fill-neon-yellow text-neon-yellow"
                      : "text-muted-foreground/30 hover:text-neon-yellow/50"
                  }`}
                />
              ))}
            </div>
            <p className="text-[10px] text-muted-foreground">Tap a star to rate</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
