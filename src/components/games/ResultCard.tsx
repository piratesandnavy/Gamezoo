import { useRef } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";

interface ResultCardProps {
  gameTitle: string;
  gameId: string;
  emoji: string;
  score: number;
  personalBest: number | null;
  isWin?: boolean;
  statLine?: string;
}

/**
 * Screenshot-ready shareable result card.
 * Designed to look great when screenshotted or shared via text.
 */
export default function ResultCard({
  gameTitle,
  gameId,
  emoji,
  score,
  personalBest,
  isWin = false,
  statLine,
}: ResultCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const shareUrl = `${window.location.origin}/game/${gameId}`;
  const isNewPB = personalBest !== null && score > personalBest;

  // Generate emoji bar (visual score representation like Wordle)
  const getScoreBar = () => {
    const filled = Math.min(Math.ceil(score / 50), 10);
    return "🟩".repeat(filled) + "⬛".repeat(Math.max(0, 10 - filled));
  };

  const shareText = [
    `${emoji} ${gameTitle} — GameZoo`,
    `Score: ${score}${isNewPB ? " 🔥 NEW PB!" : ""}`,
    statLine ? `${statLine}` : null,
    getScoreBar(),
    `Can you beat me? 👇`,
    shareUrl,
  ]
    .filter(Boolean)
    .join("\n");

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${gameTitle} — GameZoo`, text: shareText, url: shareUrl });
        return;
      } catch { /* user cancelled, fall through to copy */ }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      toast.success("Result copied! Paste it anywhere 🎉");
    } catch {
      toast.error("Failed to copy");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.3, duration: 0.3 }}
      className="w-full max-w-xs mx-auto"
    >
      {/* The card itself — screenshot-ready */}
      <div
        ref={cardRef}
        className="rounded-xl border border-primary/30 overflow-hidden"
        style={{ background: "linear-gradient(145deg, hsl(230 25% 12%), hsl(230 25% 6%))" }}
      >
        <div className="px-5 py-4 space-y-2 text-center">
          {/* Game identity */}
          <p className="text-3xl">{emoji}</p>
          <p className="font-display text-xs tracking-[0.2em] text-primary/80">{gameTitle.toUpperCase()}</p>

          {/* Score */}
          <div className="space-y-0.5">
            <p className="font-display text-3xl font-black text-neon-yellow">{score.toLocaleString()}</p>
            {statLine && <p className="text-[10px] text-muted-foreground">{statLine}</p>}
          </div>

          {/* PB indicator */}
          {isNewPB && (
            <p className="font-display text-[10px] tracking-widest text-neon-green animate-pulse">
              🔥 NEW PERSONAL BEST
            </p>
          )}

          {/* Score bar */}
          <p className="text-sm tracking-wider leading-none">{getScoreBar()}</p>

          {/* Branding */}
          <p className="font-display text-[8px] tracking-[0.3em] text-muted-foreground/40 pt-1">
            GAMEZOO.LOVABLE.APP
          </p>
        </div>
      </div>

      {/* Share button */}
      <button
        onClick={handleShare}
        className="mt-2 w-full rounded-lg bg-primary/20 border border-primary/30 py-2 font-display text-xs tracking-wider text-primary hover:bg-primary/30 transition-colors"
      >
        📤 SHARE RESULT
      </button>
    </motion.div>
  );
}
