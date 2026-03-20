import { useState, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playScore, playInvalid, playVictory, playSelect } from "@/lib/game-sounds";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useScreenShake } from "@/hooks/use-screen-shake";

export default function RichOrDeadGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [money, setMoney] = useState(0);
  const [taps, setTaps] = useState(0);
  const [dead, setDead] = useState(false);
  const [lastGain, setLastGain] = useState(0);
  const { shakeClass, triggerShake } = useScreenShake();

  useSpaceStart(() => setStarted(true), !started);

  // Death probability increases with taps: starts at 2%, grows
  const deathChance = Math.min(0.02 + taps * 0.008, 0.6);

  const tap = useCallback(() => {
    if (dead) return;
    playSelect();
    const newTaps = taps + 1;
    setTaps(newTaps);

    if (Math.random() < deathChance) {
      // Dead!
      setDead(true);
      playInvalid();
      triggerShake();
      if (!savedRef.current) {
        savedRef.current = true;
        onGameOver(money, Math.round((Date.now() - startRef.current) / 1000));
      }
      return;
    }

    // Earn money — escalating rewards for streaks
    const base = 10 + Math.floor(newTaps * 2);
    const bonus = Math.random() > 0.8 ? base * 3 : 0;
    const gain = base + bonus;
    setLastGain(gain);
    setMoney(m => m + gain);
    if (bonus > 0) playVictory(); else playScore();
  }, [dead, taps, deathChance, money, onGameOver, triggerShake]);

  const cashOut = useCallback(() => {
    if (dead) return;
    if (!savedRef.current) {
      savedRef.current = true;
      playVictory();
      onGameOver(money, Math.round((Date.now() - startRef.current) / 1000));
      setDead(true); // prevent more taps
    }
  }, [dead, money, onGameOver]);

  if (!started) return (
    <div className="text-center space-y-4 py-8">
      <p className="text-[11rem] leading-none animate-float">💰</p>
      <p className="font-display text-4xl text-foreground">RICH OR DEAD</p>
      <p className="text-sm text-muted-foreground">Tap to earn money. Each tap risks death. Cash out anytime.</p>
      <button onClick={() => setStarted(true)} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">TAP</button>
    </div>
  );

  return (
    <div className={`flex flex-col items-center justify-center h-full gap-4 relative ${shakeClass}`}>
      <div className="text-center space-y-1">
        <p className="font-display text-xs tracking-wider text-muted-foreground">TAP #{taps} • RISK {Math.round(deathChance * 100)}%</p>
        <p className="font-display text-3xl text-neon-green">${money.toLocaleString()}</p>
        {lastGain > 0 && !dead && (
          <motion.p key={taps} initial={{ y: 0, opacity: 1 }} animate={{ y: -20, opacity: 0 }} transition={{ duration: 0.8 }} className="font-display text-sm text-neon-yellow">+${lastGain}</motion.p>
        )}
      </div>

      {/* Danger bar */}
      <div className="w-48 h-2 rounded-full bg-muted overflow-hidden">
        <motion.div className="h-full bg-destructive" animate={{ width: `${deathChance * 100}%` }} transition={{ type: "spring" }} />
      </div>

      {!dead ? (
        <div className="flex gap-3">
          <button onClick={tap} className="rounded-xl bg-neon-green/20 border border-neon-green/40 px-10 py-5 font-display text-xl text-neon-green tracking-wider hover:bg-neon-green/30 active:scale-95 transition-all">
            💰 TAP
          </button>
          {money > 0 && (
            <button onClick={cashOut} className="rounded-xl bg-primary px-6 py-5 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 active:scale-95 transition-all">
              CASH OUT
            </button>
          )}
        </div>
      ) : (
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-center space-y-3">
          {savedRef.current && money > 0 && !dead ? (
            <p className="font-display text-xl text-neon-green">CASHED OUT! 💰</p>
          ) : (
            <>
              <p className="text-6xl">💀</p>
              <p className="font-display text-xl text-destructive">YOU DIED!</p>
            </>
          )}
          <p className="text-muted-foreground">Earned: ${money.toLocaleString()} in {taps} taps</p>
          <button onClick={() => { savedRef.current = false; setMoney(0); setTaps(0); setDead(false); setLastGain(0); startRef.current = Date.now(); }} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
