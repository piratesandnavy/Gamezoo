import { motion } from "framer-motion";
import type { DifficultyLevel } from "@/hooks/use-difficulty";

const OPTIONS: { level: DifficultyLevel; emoji: string; label: string; color: string; desc: string }[] = [
  { level: "chill", emoji: "😌", label: "CHILL", color: "bg-neon-green/20 border-neon-green/50 text-neon-green", desc: "Relaxed pace" },
  { level: "normal", emoji: "🎯", label: "NORMAL", color: "bg-neon-yellow/20 border-neon-yellow/50 text-neon-yellow", desc: "Balanced" },
  { level: "hard", emoji: "🔥", label: "HARD", color: "bg-secondary/20 border-secondary/50 text-secondary", desc: "Fast & tough" },
  { level: "insane", emoji: "💀", label: "INSANE", color: "bg-destructive/20 border-destructive/50 text-destructive", desc: "No mercy" },
];

interface DifficultyPickerProps {
  value: DifficultyLevel;
  onChange: (level: DifficultyLevel) => void;
  locked?: boolean;
}

export default function DifficultyPicker({ value, onChange, locked }: DifficultyPickerProps) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <p className="text-[10px] font-display tracking-widest text-muted-foreground uppercase">Difficulty</p>
      <div className="flex gap-1.5">
        {OPTIONS.map((opt) => {
          const active = value === opt.level;
          return (
            <motion.button
              key={opt.level}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              disabled={locked}
              onClick={() => onChange(opt.level)}
              className={`
                relative flex flex-col items-center gap-0.5 rounded-lg border px-2.5 py-1.5 font-display text-[9px] tracking-wider transition-all
                ${active ? opt.color + " border-2 shadow-md" : "bg-muted/30 border-border/40 text-muted-foreground hover:bg-muted/60"}
              `}
            >
              <span className="text-sm leading-none">{opt.emoji}</span>
              <span>{opt.label}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
