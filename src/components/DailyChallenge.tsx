import { useMemo } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Calendar, Target, CheckCircle, ArrowRight } from "lucide-react";
import { GAMES } from "@/lib/games-data";

/** Deterministic daily game selection using date as seed */
function getDailyChallenge() {
  const today = new Date();
  const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const storageKey = `daily_${dateStr}`;

  // Simple hash from date string
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) | 0;
  }

  // Filter to playable (non-external) games only
  const playable = GAMES.filter((g) => !g.externalUrl);
  const index = Math.abs(hash) % playable.length;
  const game = playable[index];

  // Target score: deterministic based on hash, between 50-500
  const target = 50 + (Math.abs(hash >> 4) % 451);

  // Check completion from localStorage
  let completed = false;
  try {
    completed = localStorage.getItem(storageKey) === "done";
  } catch {}

  return { game, target, dateStr, storageKey, completed };
}

export function markDailyComplete(storageKey: string) {
  try {
    localStorage.setItem(storageKey, "done");
  } catch {}
}

export function getDailyChallengeInfo() {
  return getDailyChallenge();
}

export default function DailyChallenge() {
  const { game, target, completed } = useMemo(() => getDailyChallenge(), []);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Link
        to={`/game/${game.id}?daily=true`}
        className="block rounded-xl border border-accent/30 bg-gradient-to-r from-accent/10 via-secondary/5 to-primary/10 p-4 hover:border-accent/50 transition-colors group"
      >
        <div className="flex items-center gap-4">
          {/* Icon */}
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent/20 border border-accent/30 text-2xl shrink-0">
            {completed ? <CheckCircle className="h-6 w-6 text-neon-green" /> : <span>{game.emoji}</span>}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-accent" />
              <span className="font-display text-[10px] tracking-[0.2em] text-accent">
                DAILY CHALLENGE
              </span>
            </div>
            <p className="font-display text-sm font-bold tracking-wide text-foreground truncate">
              {game.title}
            </p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Target className="h-3 w-3" />
              <span>Score {target}+ to complete</span>
              {completed && (
                <span className="font-display text-[10px] tracking-widest text-neon-green">✓ DONE</span>
              )}
            </div>
          </div>

          {/* Arrow */}
          <ArrowRight className="h-5 w-5 text-muted-foreground group-hover:text-accent transition-colors shrink-0" />
        </div>
      </Link>
    </motion.div>
  );
}
