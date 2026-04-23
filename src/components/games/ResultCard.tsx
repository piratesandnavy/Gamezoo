import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Trophy, Share2, X, Swords } from "lucide-react";
import PixelAnimal from "@/components/collectibles/PixelAnimal";
import { getAnimalById } from "@/lib/pixel-animals";
import ChallengeButton from "@/components/ChallengeButton";
import MotivationReceipt from "@/components/onboarding/MotivationReceipt";

interface ResultCardProps {
  gameTitle: string;
  gameId: string;
  emoji: string;
  score: number;
  personalBest: number | null;
  isWin?: boolean;
  statLine?: string;
  petSpecies?: string;
  petEmoji?: string;
  /** When true, renders only an icon button that opens the card in a modal */
  iconOnly?: boolean;
  /** When true (fullscreen mode), include an inline Challenge button so users don't have to exit fullscreen to challenge a friend. */
  isFullscreen?: boolean;
  /** Optional reward summary from useGameSession — drives the MotivationReceipt. */
  reward?: { gemsAwarded: number; xpAwarded: number; capNotice?: string | null } | null;
  /** Optional next-rung whisper line shown beneath the rewards. */
  nextWhisper?: string;
}

/* ── Celebratory messages based on score tier ── */
function getCelebration(score: number, isWin: boolean, isNewPB: boolean): string {
  if (isNewPB) return "🔥 New Personal Best!";
  if (isWin) {
    if (score >= 500) return "🏆 Absolutely Legendary!";
    if (score >= 300) return "⚡ On Fire!";
    if (score >= 150) return "🎯 Nailed It!";
    return "✅ Victory!";
  }
  if (score >= 300) return "💪 So Close to Greatness!";
  if (score >= 100) return "🚀 Getting Better!";
  if (score >= 30) return "🎮 Not Bad!";
  return "🎲 Better Luck Next Time!";
}

export default function ResultCard({
  gameTitle,
  gameId,
  emoji,
  score,
  personalBest,
  isWin = false,
  statLine,
  petSpecies,
  petEmoji,
  iconOnly = false,
  isFullscreen = false,
  reward = null,
  nextWhisper,
}: ResultCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const shareUrl = `${window.location.origin}/game/${gameId}`;
  const isNewPB = personalBest !== null && score > personalBest;
  const celebration = getCelebration(score, isWin, isNewPB);

  const getRank = () => {
    if (score >= 500) return { label: "S", color: "text-neon-yellow", glow: "shadow-[0_0_12px_hsl(var(--neon-yellow)/0.5)]" };
    if (score >= 300) return { label: "A", color: "text-neon-green", glow: "" };
    if (score >= 150) return { label: "B", color: "text-primary", glow: "" };
    if (score >= 50) return { label: "C", color: "text-muted-foreground", glow: "" };
    return { label: "D", color: "text-muted-foreground/50", glow: "" };
  };

  const rank = getRank();

  // Visual score bar
  const getScoreBar = () => {
    const filled = Math.min(Math.ceil(score / 50), 10);
    return "🟩".repeat(filled) + "⬛".repeat(Math.max(0, 10 - filled));
  };

  const shareText = [
    `${emoji} ${gameTitle} — GameZoo`,
    `${celebration}`,
    `Score: ${score.toLocaleString()} | Rank: ${rank.label}`,
    statLine ? statLine : null,
    getScoreBar(),
    ``,
    `Play it on gamezoo.app 👇`,
    shareUrl,
  ]
    .filter(Boolean)
    .join("\n");

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${gameTitle} — GameZoo`, text: shareText, url: shareUrl });
        return;
      } catch { /* user cancelled */ }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      toast.success("Result copied! Paste it anywhere 🎉");
    } catch {
      toast.error("Failed to copy");
    }
  };

  const handleOpen = () => {
    setOpen(true);
    handleShare();
  };

  const accentGradient = isWin || isNewPB
    ? "linear-gradient(90deg, hsl(var(--neon-green)), hsl(var(--neon-yellow)), hsl(var(--primary)))"
    : "linear-gradient(90deg, hsl(var(--primary)), hsl(var(--secondary)), hsl(var(--primary)))";

  const card = (
    <div
      ref={cardRef}
      className="relative rounded-xl overflow-hidden"
      style={{
        background: "linear-gradient(145deg, hsl(230 25% 12%), hsl(230 25% 6%))",
        border: `3px solid transparent`,
        borderImage: accentGradient,
        borderImageSlice: 1,
      }}
    >
      {/* Top accent stripe */}
      <div className="h-1.5" style={{ background: accentGradient }} />

      {/* Corner buttons (only in modal mode) */}
      {open && (
        <>
          <button
            onClick={(e) => { e.stopPropagation(); handleShare(); }}
            className="absolute top-3 left-3 z-10 flex items-center justify-center w-7 h-7 rounded-full bg-primary/20 border border-primary/30 text-primary hover:bg-primary/30 transition-colors"
            title="Share"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); setOpen(false); }}
            className="absolute top-3 right-3 z-10 flex items-center justify-center w-7 h-7 rounded-full bg-muted/30 border border-border/30 text-muted-foreground hover:bg-muted/50 transition-colors"
            title="Close"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </>
      )}

      <div className="px-5 py-5 space-y-3 text-center">
        {/* Celebration headline */}
        <motion.p
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-display text-sm tracking-wide text-neon-yellow"
        >
          {celebration}
        </motion.p>

        {/* Game identity */}
        <div className="flex items-center justify-center gap-2">
          <span className="text-3xl">{emoji}</span>
          <span className="font-display text-xs tracking-[0.2em] text-primary/80">{gameTitle.toUpperCase()}</span>
        </div>

        {/* Score + Rank */}
        <div className="flex items-center justify-center gap-4">
          <div className="space-y-0.5">
            <p className="font-display text-4xl font-black text-neon-yellow tracking-tight">{score.toLocaleString()}</p>
            {statLine && <p className="text-[10px] text-muted-foreground">{statLine}</p>}
          </div>
          <div className={`flex items-center justify-center w-10 h-10 rounded-lg border border-primary/20 font-display text-xl font-black ${rank.color} ${rank.glow}`}>
            {rank.label}
          </div>
        </div>

        {/* PB indicator */}
        {isNewPB && (
          <motion.div
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="font-display text-[10px] tracking-widest text-neon-green"
          >
            🔥 NEW PERSONAL BEST 🔥
          </motion.div>
        )}

        {/* Score bar */}
        <p className="text-sm tracking-wider leading-none">{getScoreBar()}</p>

        {/* Play CTA */}
        <p className="font-display text-[10px] tracking-[0.2em] text-muted-foreground/50">
          PLAY IT ON GAMEZOO.APP
        </p>
      </div>

      {/* Pet sticker */}
      {(() => {
        const sprite = petSpecies ? getAnimalById(petSpecies) : null;
        if (sprite) {
          return (
            <div className="absolute -bottom-1 -right-1 rotate-12 drop-shadow-lg select-none pointer-events-none">
              <PixelAnimal sprite={sprite} scale={1.5} />
            </div>
          );
        }
        if (petEmoji) {
          return (
            <div className="absolute -bottom-2 -right-2 text-3xl rotate-12 drop-shadow-lg select-none pointer-events-none">
              {petEmoji}
            </div>
          );
        }
        return null;
      })()}
    </div>
  );

  // Icon-only mode: just render a button
  if (iconOnly) {
    return (
      <>
        <button
          onClick={handleOpen}
          className="flex items-center gap-1.5 rounded-lg border border-neon-yellow/30 bg-neon-yellow/5 px-3 py-2 text-neon-yellow hover:bg-neon-yellow/10 transition-all"
          title="Share result"
        >
          <Trophy className="h-4 w-4" />
          <span className="hidden sm:inline font-display text-[10px] tracking-widest">SHARE</span>
        </button>

        {/* Modal overlay */}
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className="w-full max-w-xs space-y-2"
                onClick={(e) => e.stopPropagation()}
              >
                {card}
                {isFullscreen && (
                  <ChallengeButton
                    gameId={gameId}
                    gameTitle={gameTitle}
                    score={score}
                    compact
                    className="w-full"
                  />
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  // Full inline mode (legacy fallback)
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.3, duration: 0.3 }}
      className="w-full max-w-xs mx-auto"
    >
      {card}
      <button
        onClick={handleShare}
        className="mt-2 w-full flex items-center justify-center gap-2 rounded-lg bg-primary/20 border border-primary/30 py-2.5 font-display text-xs tracking-wider text-primary hover:bg-primary/30 transition-colors"
      >
        <Share2 className="h-3.5 w-3.5" />
        SHARE
      </button>
    </motion.div>
  );
}
