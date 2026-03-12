import { motion, AnimatePresence } from "framer-motion";
import type { DifficultyConfig } from "@/hooks/use-difficulty";

export default function DifficultyBadge({ difficulty }: { difficulty: DifficultyConfig }) {
  return (
    <AnimatePresence mode="wait">
      <motion.span
        key={difficulty.level}
        initial={{ scale: 1.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        transition={{ duration: 0.3 }}
        className={`font-display text-[10px] sm:text-xs tracking-widest ${difficulty.color}`}
      >
        {difficulty.label}
      </motion.span>
    </AnimatePresence>
  );
}
