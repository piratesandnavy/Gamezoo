import { motion, AnimatePresence } from "framer-motion";
import type { AchievementDef } from "@/lib/achievements";

interface AchievementPopupProps {
  achievements: AchievementDef[];
}

export default function AchievementPopup({ achievements }: AchievementPopupProps) {
  if (achievements.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 z-50 space-y-2 pointer-events-none">
      <AnimatePresence>
        {achievements.map((a, i) => (
          <motion.div
            key={a.key}
            initial={{ opacity: 0, x: 100, scale: 0.8 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 100 }}
            transition={{ delay: i * 0.3, type: "spring", stiffness: 300, damping: 20 }}
            className="flex items-center gap-3 rounded-xl border border-neon-yellow/40 bg-background/95 backdrop-blur-sm px-4 py-3 shadow-lg shadow-neon-yellow/10"
          >
            <span className="text-2xl">{a.emoji}</span>
            <div>
              <p className="font-display text-[10px] tracking-[0.2em] text-neon-yellow">
                ACHIEVEMENT UNLOCKED
              </p>
              <p className="font-display text-sm font-bold text-foreground">{a.label}</p>
              <p className="text-[10px] text-muted-foreground">{a.description}</p>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
