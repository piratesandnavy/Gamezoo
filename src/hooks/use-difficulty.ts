import { useMemo } from "react";

export type DifficultyLevel = "chill" | "normal" | "hard" | "insane";

export interface DifficultyConfig {
  level: DifficultyLevel;
  label: string;
  color: string;
  /** 0-3 index for easy math */
  index: number;
  /** Generic speed multiplier: 1 = normal, <1 = slower/easier, >1 = faster/harder */
  speedMultiplier: number;
  /** Enemy count / density multiplier */
  enemyMultiplier: number;
  /** How forgiving: >1 = more lives/time, <1 = fewer */
  forgivenessMultiplier: number;
}

const LEVELS: { threshold: number; config: Omit<DifficultyConfig, "speedMultiplier" | "enemyMultiplier" | "forgivenessMultiplier"> & { speed: number; enemy: number; forgiveness: number } }[] = [
  { threshold: 0, config: { level: "chill", label: "😌 CHILL", color: "text-neon-green", index: 0, speed: 0.6, enemy: 0.5, forgiveness: 1.5 } },
  { threshold: 200, config: { level: "normal", label: "🎯 NORMAL", color: "text-neon-yellow", index: 1, speed: 1.0, enemy: 1.0, forgiveness: 1.0 } },
  { threshold: 600, config: { level: "hard", label: "🔥 HARD", color: "text-secondary", index: 2, speed: 1.4, enemy: 1.4, forgiveness: 0.7 } },
  { threshold: 1500, config: { level: "insane", label: "💀 INSANE", color: "text-destructive", index: 3, speed: 1.8, enemy: 1.8, forgiveness: 0.5 } },
];

/**
 * Auto-progression difficulty based on current score.
 * Pass custom thresholds to override defaults.
 */
export function useDifficulty(
  score: number,
  customThresholds?: [number, number, number, number]
): DifficultyConfig {
  return useMemo(() => {
    const thresholds = customThresholds || LEVELS.map(l => l.threshold);
    let picked = LEVELS[0];
    for (let i = LEVELS.length - 1; i >= 0; i--) {
      if (score >= (thresholds[i] ?? LEVELS[i].threshold)) {
        picked = LEVELS[i];
        break;
      }
    }
    const c = picked.config;
    return {
      level: c.level,
      label: c.label,
      color: c.color,
      index: c.index,
      speedMultiplier: c.speed,
      enemyMultiplier: c.enemy,
      forgivenessMultiplier: c.forgiveness,
    };
  }, [score, customThresholds]);
}
