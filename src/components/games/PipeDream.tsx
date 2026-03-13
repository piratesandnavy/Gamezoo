import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Flame } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playScore, playHit, playGameOver } from "@/lib/game-sounds";

const W = 300, H = 340;

interface Obstacle { x: number; gaps: { y: number; h: number }[]; passed: boolean }

export default function PipeDream({ onGameOver, controlsPortalRef }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [countdown, setCountdown] = useState<string | null>(null);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    rocketX: 60, rocketY: H / 2, vy: 0, thrust: false,
    obstacles: [] as Obstacle[], score: 0, over: false, timer: 0, fuel: 100
  });

  const difficulty = useDifficulty(score, baseDifficulty);
  const diffRef = useRef(difficulty);
  diffRef.current = difficulty;

  const reset = () => {
    s.current = { rocketX: 60, rocketY: H / 2, vy: 0, thrust: false, obstacles: [], score: 0, over: false, timer: 0, fuel: 100 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); setCountdown(null); startRef.current = Date.now();
  };

  const beginCountdown = () => {
    const steps = ["3", "2", "1", "READY", "GO!"];
    let i = 0;
    setCountdown(steps[0]);
    const iv = setInterval(() => {
      i++;
      if (i < steps.length) {
        setCountdown(steps[i]);
      } else {
        clearInterval(iv);
        setCountdown(null);
        setStarted(true);
        startRef.current = Date.now();
      }
    }, 700);
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onDown = () => { st.thrust = true; };
    const onUp = () => { st.thrust = false; };
    const onTouchStart = (e: TouchEvent) => { e.preventDefault(); st.thrust = true; };
    const onTouchEnd = () => { st.thrust = false; };
    c.addEventListener("mousedown", onDown); c.addEventListener("mouseup", onUp);
    c.addEventListener("touchstart", onTouchStart, { passive: false }); c.addEventListener("touchend", onTouchEnd);

    let raf: number;
    const loop = () => {
      const diff = diffRef.current;
      st.timer++;
      if (st.thrust && st.fuel > 0) { st.vy -= 0.4; st.fuel = Math.max(0, st.fuel - 0.3); }
      st.vy += 0.2;
      st.vy = Math.max(-5, Math.min(5, st.vy));
      st.rocketY += st.vy;

      if (!st.thrust) st.fuel = Math.min(100, st.fuel + 0.08);

      if (st.timer % Math.max(40, Math.round(80 / diff.speedMultiplier)) === 0) {
        const gapCount = 1 + (st.score > 10 ? 1 : 0);
        const gaps: { y: number; h: number }[] = [];
        const gapSize = Math.max(50, 110 - st.score * 2 - diff.index * 10);
        for (let i = 0; i < gapCount; i++) {
          gaps.push({ y: 40 + Math.random() * (H - 140), h: gapSize });
        }
        gaps.sort((a, b) => a.y - b.y);
        st.obstacles.push({ x: W + 20, gaps, passed: false });
      }

      const speed = (2 + st.score * 0.06) * diff.speedMultiplier;
      st.obstacles.forEach(o => { o.x -= speed; });
      st.obstacles = st.obstacles.filter(o => o.x > -50);

      const rr = 10;
      st.obstacles.forEach(o => {
        if (st.rocketX + rr > o.x && st.rocketX - rr < o.x + 30) {
          let inGap = false;
          for (const g of o.gaps) {
            if (st.rocketY > g.y && st.rocketY < g.y + g.h) { inGap = true; break; }
          }
          if (!inGap && !st.over) {
            st.over = true; playHit(); setGameOver(true);
            if (!savedRef.current) { savedRef.current = true; playGameOver(); onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          }
        }
        if (!o.passed && o.x + 30 < st.rocketX) { o.passed = true; st.score++; playScore(); setScore(st.score); }
      });

      if ((st.rocketY > H - 10 || st.rocketY < 10) && !st.over) {
        st.over = true; playHit(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; playGameOver(); onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      // draw
      ctx.fillStyle = "#0a0a2e"; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 30; i++) {
        const sx = ((i * 97 + st.timer * 0.3) % W);
        const sy = (i * 73) % H;
        ctx.fillStyle = `rgba(255,255,255,${0.3 + (i % 3) * 0.2})`;
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }

      st.obstacles.forEach(o => {
        ctx.fillStyle = "#455a64";
        let prevEnd = 0;
        o.gaps.forEach(g => {
          ctx.fillRect(o.x, prevEnd, 30, g.y - prevEnd);
          prevEnd = g.y + g.h;
        });
        ctx.fillRect(o.x, prevEnd, 30, H - prevEnd);
        ctx.fillStyle = "#607d8b";
        o.gaps.forEach(g => {
          ctx.fillRect(o.x - 2, g.y - 4, 34, 4);
          ctx.fillRect(o.x - 2, g.y + g.h, 34, 4);
        });
      });

      ctx.save(); ctx.translate(st.rocketX, st.rocketY);
      const angle = st.vy * 0.06;
      ctx.rotate(angle);
      ctx.fillStyle = "#e0e0e0"; ctx.beginPath();
      ctx.moveTo(15, 0); ctx.lineTo(-8, -7); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#f44336"; ctx.beginPath();
      ctx.moveTo(15, 0); ctx.lineTo(10, -4); ctx.lineTo(10, 4); ctx.closePath(); ctx.fill();
      if (st.thrust && st.fuel > 0) {
        const flameLen = 8 + Math.random() * 8;
        ctx.fillStyle = "#ff9800"; ctx.beginPath();
        ctx.moveTo(-8, -3); ctx.lineTo(-8 - flameLen, 0); ctx.lineTo(-8, 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#ffd600"; ctx.beginPath();
        ctx.moveTo(-8, -1.5); ctx.lineTo(-8 - flameLen * 0.6, 0); ctx.lineTo(-8, 1.5); ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 24px monospace";
      ctx.fillText(`${st.score}`, W / 2 - 10, 40);
      // difficulty label
      ctx.fillStyle = diff.level === "insane" ? "#f44" : diff.level === "hard" ? "#f90" : diff.level === "normal" ? "#ff0" : "#4f4";
      ctx.font = "bold 10px monospace";
      ctx.fillText(diff.label.replace(/./u, "").trim(), W - 70, 20);
      // fuel bar
      ctx.fillStyle = "rgba(255,255,255,0.2)"; ctx.fillRect(15, H - 20, 80, 8);
      ctx.fillStyle = st.fuel > 25 ? "#4caf50" : "#f44336"; ctx.fillRect(15, H - 20, st.fuel * 0.8, 8);
      ctx.fillStyle = "#999"; ctx.font = "9px monospace"; ctx.fillText("FUEL", 15, H - 24);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mouseup", onUp); c.removeEventListener("touchstart", onTouchStart); c.removeEventListener("touchend", onTouchEnd); };
  }, [started, gameOver, onGameOver]);

  const thrustOn = () => { if (started && !gameOver) s.current.thrust = true; };
  const thrustOff = () => { s.current.thrust = false; };

  const showControls = (started && !gameOver) || !!countdown;
  const controls = showControls ? (
    <div className="flex gap-4 justify-center w-full">
      {[0, 1].map((i) => (
        <button
          key={i}
          onMouseDown={thrustOn}
          onMouseUp={thrustOff}
          onMouseLeave={thrustOff}
          onTouchStart={(e) => { e.preventDefault(); thrustOn(); }}
          onTouchEnd={thrustOff}
          className="flex-1 max-w-[140px] aspect-square rounded-xl bg-primary/20 border-2 border-primary/40 flex items-center justify-center active:bg-primary/40 active:border-primary active:scale-95 transition-all touch-none select-none"
        >
          <Flame className="h-10 w-10 text-primary drop-shadow-[0_0_8px_hsl(var(--primary)/0.5)]" />
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div className="flex flex-col items-center gap-3 relative">
      <div className="relative">
        <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[375px]" style={{ aspectRatio: `${W}/${H}` }} />
        {countdown && (
          <motion.div
            key={countdown}
            initial={{ scale: 2, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm rounded-lg"
          >
            <span className="font-display text-5xl font-bold text-primary drop-shadow-[0_0_20px_hsl(var(--primary)/0.6)]">
              {countdown}
            </span>
          </motion.div>
        )}
      </div>
      {!started && !gameOver && !countdown && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Hold to thrust up, release to fall! Fly through gaps! 🚀</p>
          <p className="text-xs text-muted-foreground/70">⚡ Gets faster as you score!</p>
           <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
           <button onClick={beginCountdown} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">START</button>
        </motion.div>
      )}
      {controls && !(controlsPortalRef?.current) && controls}
      {controls && controlsPortalRef?.current && createPortal(controls, controlsPortalRef.current)}
      {gameOver && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-lg text-foreground">Score: {score}</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
