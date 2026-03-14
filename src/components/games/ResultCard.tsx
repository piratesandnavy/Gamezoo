import { useRef } from "react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { Share2 } from "lucide-react";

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
 * Screenshot-ready shareable result card with "Beat Me" CTA.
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

  // Visual score bar (Wordle-style)
  const getScoreBar = () => {
    const filled = Math.min(Math.ceil(score / 50), 10);
    return "🟩".repeat(filled) + "⬛".repeat(Math.max(0, 10 - filled));
  };

  // Rank badge based on score
  const getRank = () => {
    if (score >= 500) return { label: "S", color: "text-neon-yellow", glow: "shadow-[0_0_12px_hsl(var(--neon-yellow)/0.5)]" };
    if (score >= 300) return { label: "A", color: "text-neon-green", glow: "" };
    if (score >= 150) return { label: "B", color: "text-primary", glow: "" };
    if (score >= 50) return { label: "C", color: "text-muted-foreground", glow: "" };
    return { label: "D", color: "text-muted-foreground/50", glow: "" };
  };

  const rank = getRank();

  const shareText = [
    `${emoji} ${gameTitle} — GameZoo`,
    `Score: ${score.toLocaleString()}${isNewPB ? " 🔥 NEW PB!" : ""} | Rank: ${rank.label}`,
    statLine ? `${statLine}` : null,
    getScoreBar(),
    ``,
    `Think you can beat me? 👇`,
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
      {/* The card — screenshot-ready */}
      <div
        ref={cardRef}
        className="rounded-xl border border-primary/30 overflow-hidden"
        style={{ background: "linear-gradient(145deg, hsl(230 25% 12%), hsl(230 25% 6%))" }}
      >
        {/* Top accent stripe */}
        <div
          className="h-1"
          style={{
            background: isWin
              ? "linear-gradient(90deg, hsl(var(--neon-green)), hsl(var(--primary)), hsl(var(--neon-yellow)))"
              : "linear-gradient(90deg, hsl(var(--destructive)), hsl(var(--secondary)), hsl(var(--destructive)))",
          }}
        />

        <div className="px-5 py-4 space-y-3 text-center">
          {/* Game identity row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{emoji}</span>
              <span className="font-display text-[10px] tracking-[0.2em] text-primary/80">{gameTitle.toUpperCase()}</span>
            </div>
            {/* Rank badge */}
            <div className={`flex items-center justify-center w-8 h-8 rounded-lg border border-primary/20 font-display text-lg font-black ${rank.color} ${rank.glow}`}>
              {rank.label}
            </div>
          </div>

          {/* Score */}
          <div className="space-y-1">
            <p className="font-display text-4xl font-black text-neon-yellow tracking-tight">{score.toLocaleString()}</p>
            {statLine && <p className="text-[10px] text-muted-foreground">{statLine}</p>}
          </div>

          {/* PB indicator */}
          {isNewPB && (
            <motion.p
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="font-display text-[10px] tracking-widest text-neon-green"
            >
              🔥 NEW PERSONAL BEST
            </motion.p>
          )}

          {/* Score bar */}
          <p className="text-sm tracking-wider leading-none">{getScoreBar()}</p>

          {/* Beat Me CTA */}
          <div className="rounded-lg bg-primary/10 border border-primary/20 px-3 py-2 space-y-1">
            <p className="font-display text-[9px] tracking-[0.25em] text-muted-foreground/60">THINK YOU CAN BEAT ME?</p>
            <p className="text-[10px] text-primary/70 font-mono truncate">{shareUrl.replace("https://", "")}</p>
          </div>

          {/* Branding */}
          <p className="font-display text-[7px] tracking-[0.3em] text-muted-foreground/30">
            GAMEZOO.LOVABLE.APP
          </p>
        </div>
      </div>

      {/* Share button */}
      <button
        onClick={handleShare}
        className="mt-2 w-full flex items-center justify-center gap-2 rounded-lg bg-primary/20 border border-primary/30 py-2.5 font-display text-xs tracking-wider text-primary hover:bg-primary/30 transition-colors"
      >
        <Share2 className="h-3.5 w-3.5" />
        SHARE &amp; CHALLENGE A FRIEND
      </button>
    </motion.div>
  );
}
