import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playScore, playInvalid, playVictory, playSelect } from "@/lib/game-sounds";
import { useSpaceStart } from "@/hooks/use-space-start";

const OUTCOMES = [
  { label: "💎 Jackpot!", points: 500, color: "text-neon-yellow" },
  { label: "🪙 Nice!", points: 100, color: "text-neon-green" },
  { label: "🪙 Lucky!", points: 150, color: "text-neon-green" },
  { label: "✨ Decent", points: 50, color: "text-primary" },
  { label: "😐 Meh", points: 10, color: "text-muted-foreground" },
  { label: "💀 Cursed!", points: -100, color: "text-destructive" },
  { label: "🔥 Burned!", points: -50, color: "text-destructive" },
  { label: "🎁 Surprise!", points: 200, color: "text-neon-yellow" },
  { label: "💸 Pickpocketed!", points: -75, color: "text-destructive" },
  { label: "⚡ Zapped!", points: -30, color: "text-destructive" },
  { label: "🌟 Blessed!", points: 300, color: "text-neon-yellow" },
  { label: "😴 Nothing", points: 0, color: "text-muted-foreground" },
];

const MAX_ROUNDS = 10;

export default function LifeLotteryGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [current, setCurrent] = useState<typeof OUTCOMES[0] | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [done, setDone] = useState(false);

  useSpaceStart(() => setStarted(true), !started);

  const pull = useCallback(() => {
    if (spinning || done) return;
    setSpinning(true);
    playSelect();

    setTimeout(() => {
      const outcome = OUTCOMES[Math.floor(Math.random() * OUTCOMES.length)];
      setCurrent(outcome);
      setSpinning(false);
      const newScore = score + outcome.points;
      setScore(newScore);
      const newRound = round + 1;
      setRound(newRound);

      if (outcome.points > 100) playVictory();
      else if (outcome.points > 0) playScore();
      else if (outcome.points < 0) playInvalid();

      if (newRound >= MAX_ROUNDS) {
        setDone(true);
        if (!savedRef.current) {
          savedRef.current = true;
          onGameOver(Math.max(0, newScore), Math.round((Date.now() - startRef.current) / 1000));
        }
      }
    }, 600);
  }, [spinning, done, score, round, onGameOver]);

  if (!started) return (
    <div className="text-center space-y-4 py-8">
      <p className="text-[11rem] leading-none animate-float">🎰</p>
      <p className="font-display text-4xl text-foreground">LIFE LOTTERY</p>
      <p className="text-sm text-muted-foreground">Press the button 10 times. Fate decides your score.</p>
      <button onClick={() => setStarted(true)} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">PULL</button>
    </div>
  );

  return (
    <div className="flex flex-col items-center justify-center h-full gap-6 relative">
      <div className="text-center space-y-1">
        <p className="font-display text-xs tracking-wider text-muted-foreground">ROUND {round}/{MAX_ROUNDS}</p>
        <p className="font-display text-2xl text-foreground">Score: <span className={score >= 0 ? "text-neon-green" : "text-destructive"}>{score}</span></p>
      </div>

      <AnimatePresence mode="wait">
        {current && !spinning && (
          <motion.div key={round} initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: 180 }} className="text-center space-y-2">
            <p className="text-6xl">{current.label.split(" ")[0]}</p>
            <p className={`font-display text-xl ${current.color}`}>{current.label}</p>
            <p className={`font-display text-lg ${current.points >= 0 ? "text-neon-green" : "text-destructive"}`}>
              {current.points >= 0 ? "+" : ""}{current.points}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {spinning && (
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 0.5, repeat: Infinity, ease: "linear" }} className="text-6xl">🎰</motion.div>
      )}

      {!done ? (
        <button onClick={pull} disabled={spinning} className="rounded-xl bg-primary px-10 py-4 font-display text-lg text-primary-foreground tracking-wider hover:bg-primary/90 disabled:opacity-50 transition-all active:scale-95">
          {spinning ? "..." : "PULL"}
        </button>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-3">
          <p className="font-display text-xl text-neon-green">GAME OVER 🎰</p>
          <p className="text-muted-foreground">Final Score: {Math.max(0, score)}</p>
          <button onClick={() => { savedRef.current = false; setRound(0); setScore(0); setCurrent(null); setDone(false); }} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
