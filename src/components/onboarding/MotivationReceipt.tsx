import { motion } from "framer-motion";
import { ArrowRight, X } from "lucide-react";
import { Link } from "react-router-dom";
import RewardChip from "./RewardChip";
import { useState } from "react";

interface MotivationReceiptProps {
  /** Headline of what just happened, e.g. "PLAYED SNAKE". */
  did: string;
  /** Gems earned this action (omit for none). */
  gems?: number;
  /** XP earned this action (omit for none). */
  xp?: number;
  /** Extra inline chip text, e.g. emoji icon for collectible. */
  trailingChip?: React.ReactNode;
  /** Whisper for the next rung — short, encouraging. */
  nextWhisper?: string;
  /** CTA label & link (defaults to "Play Again"). */
  ctaLabel?: string;
  ctaHref?: string;
  /** Optional secondary callback (e.g., trigger Play Again on same page). */
  onCtaClick?: () => void;
  /** Optional dismiss handler. */
  onDismiss?: () => void;
  /** Cap notice if the user is gem-capped. */
  capNotice?: string | null;
  className?: string;
}

/**
 * The single recurring "you did X, earned Y, try Z" UI primitive.
 * Used after game over, pet care, referral events, claim flows, etc.
 */
export default function MotivationReceipt({
  did,
  gems,
  xp,
  trailingChip,
  nextWhisper,
  ctaLabel = "Play Again",
  ctaHref,
  onCtaClick,
  onDismiss,
  capNotice,
  className = "",
}: MotivationReceiptProps) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  const hasReward = (gems ?? 0) > 0 || (xp ?? 0) > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`relative w-full max-w-xs mx-auto rounded-xl border border-primary/20 bg-card/80 p-4 space-y-3 backdrop-blur-sm ${className}`}
    >
      {onDismiss && (
        <button
          onClick={() => {
            setDismissed(true);
            onDismiss();
          }}
          className="absolute top-2 right-2 text-muted-foreground/60 hover:text-foreground transition-colors"
          aria-label="Dismiss"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      <div className="space-y-1">
        <p className="font-display text-[10px] tracking-[0.2em] text-muted-foreground/70">
          YOU JUST DID
        </p>
        <p className="font-display text-sm tracking-wider text-foreground">{did}</p>
      </div>

      {hasReward && (
        <div className="space-y-1">
          <p className="font-display text-[10px] tracking-[0.2em] text-muted-foreground/70">
            YOU EARNED
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <RewardChip gems={gems} xp={xp} />
            {trailingChip}
          </div>
        </div>
      )}

      {capNotice && (
        <p className="text-[11px] leading-snug text-neon-yellow/80">{capNotice}</p>
      )}

      {nextWhisper && (
        <div className="space-y-1 pt-1 border-t border-border/30">
          <p className="font-display text-[10px] tracking-[0.2em] text-muted-foreground/70">
            TRY NEXT
          </p>
          <p className="text-xs leading-snug text-foreground/80">{nextWhisper}</p>
        </div>
      )}

      {(ctaHref || onCtaClick) && (
        <div className="pt-1">
          {ctaHref ? (
            <Link
              to={ctaHref}
              onClick={onCtaClick}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 font-display text-[10px] tracking-widest text-primary hover:bg-primary/20 transition-colors"
            >
              {ctaLabel}
              <ArrowRight className="h-3 w-3" />
            </Link>
          ) : (
            <button
              onClick={onCtaClick}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 font-display text-[10px] tracking-widest text-primary hover:bg-primary/20 transition-colors"
            >
              {ctaLabel}
              <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}
