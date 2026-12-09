import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface CommunityGameRendererProps {
  htmlCode: string;
  onGameOver: (score: number) => void;
  creatorUsername?: string;
  title?: string;
}

export default function CommunityGameRenderer({ htmlCode, onGameOver, creatorUsername, title }: CommunityGameRendererProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [showCredit, setShowCredit] = useState(!!creatorUsername);

  const handleMessage = useCallback((event: MessageEvent) => {
    // Only accept results from the game frame this component mounted.
    if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
    if (event.data?.type === "GAME_OVER" && typeof event.data.score === "number" && Number.isFinite(event.data.score)) {
      onGameOver(event.data.score);
    }
  }, [onGameOver]);

  useEffect(() => {
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [handleMessage]);

  // Auto-dismiss credit after 3 seconds
  useEffect(() => {
    if (!showCredit) return;
    const t = setTimeout(() => setShowCredit(false), 3000);
    return () => clearTimeout(t);
  }, [showCredit]);

  // Create blob URL for the HTML
  const blobUrl = useRef<string | null>(null);

  useEffect(() => {
    if (showCredit) return; // Don't load iframe until credit dismissed
    if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    const blob = new Blob([htmlCode], { type: "text/html" });
    blobUrl.current = URL.createObjectURL(blob);
    if (iframeRef.current) {
      iframeRef.current.src = blobUrl.current;
    }
    return () => {
      if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
    };
  }, [htmlCode, showCredit]);

  return (
    <div className="w-full h-full relative" style={{ minHeight: "400px" }}>
      <AnimatePresence>
        {showCredit && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-background/95 rounded-lg cursor-pointer"
            onClick={() => setShowCredit(false)}
          >
            {title && (
              <p className="font-display text-lg tracking-wider text-foreground">🎮 {title}</p>
            )}
            <p className="text-sm text-muted-foreground">
              Created by <span className="text-primary font-semibold">{creatorUsername}</span>
            </p>
            <p className="text-xs text-muted-foreground/60 animate-pulse">Tap to play</p>
          </motion.div>
        )}
      </AnimatePresence>

      {!showCredit && (
        <iframe
          ref={iframeRef}
          sandbox="allow-scripts"
          className="w-full h-full border-0 rounded-lg bg-background"
          style={{ minHeight: "400px" }}
          title="Community Game"
        />
      )}
    </div>
  );
}
