import { useState, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playScore, playVictory, playSelect } from "@/lib/game-sounds";
import { useSpaceStart } from "@/hooks/use-space-start";

const MILESTONES: Record<number, { emoji: string; msg: string }> = {
  10: { emoji: "😊", msg: "Warming up..." },
  50: { emoji: "🔥", msg: "Getting hot!" },
  100: { emoji: "💯", msg: "Triple digits!" },
  250: { emoji: "⚡", msg: "Electrifying!" },
  500: { emoji: "🌟", msg: "Half a thousand!" },
  1000: { emoji: "🏆", msg: "ONE THOUSAND!" },
  2000: { emoji: "🚀", msg: "Still going?!" },
  5000: { emoji: "👽", msg: "Inhuman..." },
  10000: { emoji: "🤯", msg: "TEN THOUSAND?!" },
};

export default function InfiniteButtonGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [clicks, setClicks] = useState(0);
  const [milestone, setMilestone] = useState<{ emoji: string; msg: string } | null>(null);
  const [stopped, setStopped] = useState(false);

  useSpaceStart(() => setStarted(true), !started);

  const click = useCallback(() => {
    if (stopped) return;
    const next = clicks + 1;
    setClicks(next);

    if (MILESTONES[next]) {
      setMilestone(MILESTONES[next]);
      playVictory();
    } else if (next % 100 === 0) {
      playScore();
    } else {
      playSelect();
    }
  }, [clicks, stopped]);

  const stop = useCallback(() => {
    if (stopped) return;
    setStopped(true);
    if (!savedRef.current) {
      savedRef.current = true;
      onGameOver(clicks, Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [stopped, clicks, onGameOver]);

  // Button visual changes based on clicks
  const hue = (clicks * 3) % 360;
  const scale = 1 + Math.min(clicks / 1000, 0.5);

  if (!started) return (
    <div className="text-center space-y-4 py-8">
      <p className="text-[11rem] leading-none animate-float">🔘</p>
      <p className="font-display text-4xl text-foreground">THE INFINITE BUTTON</p>
      <p className="text-sm text-muted-foreground">Click. Keep clicking. Something happens if you don't stop.</p>
      <button onClick={() => setStarted(true)} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">BEGIN</button>
    </div>
  );

  return (
    <div className="flex flex-col items-center justify-center h-full gap-6 relative">
      <p className="font-display text-5xl text-foreground tabular-nums">{clicks.toLocaleString()}</p>

      {milestone && (
        <motion.div key={milestone.msg} initial={{ scale: 0, y: 20 }} animate={{ scale: 1, y: 0 }} className="text-center">
          <p className="text-4xl">{milestone.emoji}</p>
          <p className="font-display text-sm text-neon-yellow tracking-wider">{milestone.msg}</p>
        </motion.div>
      )}

      {!stopped ? (
        <>
          <motion.button
            onClick={click}
            whileTap={{ scale: 0.9 }}
            style={{ filter: `hue-rotate(${hue}deg)`, transform: `scale(${scale})` }}
            className="w-32 h-32 rounded-full bg-primary font-display text-2xl text-primary-foreground shadow-lg hover:shadow-xl transition-shadow active:shadow-inner"
          >
            PUSH
          </motion.button>
          <button onClick={stop} className="rounded-lg bg-muted px-4 py-2 font-display text-xs text-muted-foreground tracking-wider hover:text-foreground hover:bg-muted/80 transition-colors">
            I'M DONE
          </button>
        </>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-3">
          <p className="font-display text-xl text-neon-green">FINAL COUNT: {clicks.toLocaleString()} 🔘</p>
          <button onClick={() => { savedRef.current = false; setClicks(0); setMilestone(null); setStopped(false); startRef.current = Date.now(); }} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
