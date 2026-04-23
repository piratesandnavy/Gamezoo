import { Gem, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

interface RewardChipProps {
  gems?: number;
  xp?: number;
  /** Tone of the chip — affects color. */
  tone?: "earned" | "pending" | "muted";
  className?: string;
  /** Optional leading label, e.g. "PENDING" or "+". */
  label?: string;
}

/**
 * Small reusable pill: "+12 💎 +120 XP". One UI primitive,
 * used wherever a reward fires (or is teased).
 */
export default function RewardChip({
  gems,
  xp,
  tone = "earned",
  className,
  label,
}: RewardChipProps) {
  const toneClasses = {
    earned: "bg-neon-yellow/10 text-neon-yellow border-neon-yellow/30",
    pending: "bg-primary/10 text-primary border-primary/30",
    muted: "bg-muted/40 text-muted-foreground border-border/40",
  }[tone];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-display text-[10px] tracking-wider",
        toneClasses,
        className,
      )}
    >
      {label && <span className="opacity-70">{label}</span>}
      {gems !== undefined && gems > 0 && (
        <span className="inline-flex items-center gap-0.5">
          <Gem className="h-3 w-3" />
          {gems}
        </span>
      )}
      {xp !== undefined && xp > 0 && (
        <span className="inline-flex items-center gap-0.5">
          <Zap className="h-3 w-3" />
          {xp} XP
        </span>
      )}
    </span>
  );
}
