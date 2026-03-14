import { useState, useEffect } from "react";
import { Share2, Check, Link as LinkIcon } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import ChallengeButton from "@/components/ChallengeButton";

export default function ShareButton({ gameTitle, gameId, autoOpenChallenge = false }: { gameTitle: string; gameId: string; autoOpenChallenge?: boolean }) {
  const [open, setOpen] = useState(autoOpenChallenge);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (autoOpenChallenge) setOpen(true);
  }, [autoOpenChallenge]);

  const shareUrl = `${window.location.origin}/game/${gameId}`;
  const shareText = `🎮 Check out ${gameTitle} on GameZoo!`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy link");
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: gameTitle, text: shareText, url: shareUrl });
      } catch { /* user cancelled */ }
    } else {
      handleCopyLink();
    }
  };

  return (
    <div className="mx-auto w-full rounded-xl gradient-card neon-border overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-6 sm:px-8"
      >
        <div className="flex items-center gap-3">
          <Share2 className="h-5 w-5 text-primary" />
          <h2 className="font-display text-lg font-bold tracking-wide text-foreground whitespace-nowrap">
            SHARE THE FUN
          </h2>
        </div>
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <svg className="h-5 w-5 text-muted-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
        </motion.div>
      </button>

      <AnimatePresence mode="wait">
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="px-6 pb-6 sm:px-8 space-y-3">
              <p className="text-sm text-muted-foreground">
                Share this game with friends and challenge them to beat your score!
              </p>

              {/* Buttons left, QR right */}
              <div className="flex gap-3 items-center">
                <div className="flex-1 flex flex-col gap-2">
                  <button
                    onClick={handleCopyLink}
                    className="flex items-center justify-center gap-2 rounded-lg bg-muted/50 border border-border/30 px-4 py-2.5 font-display text-xs tracking-wider text-foreground hover:bg-muted transition-colors"
                  >
                    {copied ? <Check className="h-4 w-4 text-neon-green" /> : <LinkIcon className="h-4 w-4" />}
                    {copied ? "COPIED!" : "COPY LINK"}
                  </button>
                  <button
                    onClick={handleNativeShare}
                    className="flex items-center justify-center gap-2 rounded-lg bg-primary/20 border border-primary/30 px-4 py-2.5 font-display text-xs tracking-wider text-primary hover:bg-primary/30 transition-colors"
                  >
                    <Share2 className="h-4 w-4" />
                    SHARE
                  </button>
                </div>
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(shareUrl)}&bgcolor=1a1a2e&color=ffffff&format=png`}
                    alt="QR code to share this game"
                    className="rounded-lg border border-border/30"
                    width={100}
                    height={100}
                  />
                  <p className="font-display text-[9px] tracking-wider text-muted-foreground">SCAN TO PLAY</p>
                </div>
              </div>

              {/* Challenge button underneath */}
              <ChallengeButton gameId={gameId} gameTitle={gameTitle} autoOpen={autoOpenChallenge} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
