import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import type { AchievementDef } from "@/lib/achievements";

interface AchievementSheetProps {
  achievements: AchievementDef[];
}

const AUTO_DISMISS_MS = 30000;

/**
 * Mobile-first prompt sheet for achievement unlocks. Each achievement
 * gets its own slide with a big OK button so it can't be missed.
 */
export default function AchievementSheet({ achievements }: AchievementSheetProps) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (achievements.length === 0) return;
    setOpen(true);
    setIndex(0);
  }, [achievements]);

  // Auto-dismiss progress ring
  useEffect(() => {
    if (!open) return;
    setProgress(100);
    const start = Date.now();
    const tick = setInterval(() => {
      const elapsed = Date.now() - start;
      const pct = Math.max(0, 100 - (elapsed / AUTO_DISMISS_MS) * 100);
      setProgress(pct);
      if (pct <= 0) {
        clearInterval(tick);
        setOpen(false);
      }
    }, 100);
    return () => clearInterval(tick);
  }, [open, index]);

  if (achievements.length === 0) return null;

  const current = achievements[index];
  const hasNext = index < achievements.length - 1;

  const advance = () => {
    if (hasNext) {
      setIndex((i) => i + 1);
    } else {
      setOpen(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side="bottom"
        className="rounded-t-2xl border-t border-neon-yellow/40 bg-background pb-8"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={current?.key}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex flex-col items-center gap-4 py-4"
          >
            {/* Progress ring */}
            <div className="relative h-1 w-full bg-muted/30 rounded-full overflow-hidden">
              <motion.div
                className="absolute inset-y-0 left-0 bg-neon-yellow"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="font-display text-[10px] tracking-[0.3em] text-neon-yellow">
              ACHIEVEMENT UNLOCKED
            </p>
            <motion.span
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 0.6, repeat: 1 }}
              className="text-6xl"
            >
              {current?.emoji}
            </motion.span>
            <h2 className="font-display text-xl font-bold text-foreground text-center">
              {current?.label}
            </h2>
            <p className="text-sm text-muted-foreground text-center max-w-xs">
              {current?.description}
            </p>

            {achievements.length > 1 && (
              <p className="text-[10px] font-display tracking-wider text-muted-foreground/70">
                {index + 1} of {achievements.length}
              </p>
            )}

            <Button
              onClick={advance}
              className="w-full max-w-xs font-display tracking-wider mt-2"
            >
              {hasNext ? "NEXT" : "OK, GOT IT"}
            </Button>
          </motion.div>
        </AnimatePresence>
      </SheetContent>
    </Sheet>
  );
}
