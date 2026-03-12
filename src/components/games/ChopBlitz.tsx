import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 400, H = 350;
const FRUITS = ["🍎", "🍊", "🍋", "🍉", "🍇", "🍓", "🥝", "🍌", "🍑"];

interface Target { x: number; y: number; emoji: string; bomb: boolean; spawnT: number; lifespan: number; chopped: boolean }

export default function ChopBlitz({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({ targets: [] as Target[], score: 0, combo: 0, lives: 3, timer: 0, over: false, lastChopT: 0 });

  const reset = () => {
    s.current = { targets: [], score: 0, combo: 0, lives: 3, timer: 0, over: false, lastChopT: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();

    const onClick = (e: MouseEvent) => {
      const r = rect(); const mx = (e.clientX - r.left) * (W / r.width); const my = (e.clientY - r.top) * (H / r.height);
      let hit = false;
      st.targets.forEach(t => {
        if (!t.chopped && Math.hypot(mx - t.x, my - t.y) < 28) {
          t.chopped = true;
          if (t.bomb) { playHit(); st.lives--; st.combo = 0; }
          else {
            const now = st.timer;
            if (now - st.lastChopT < 15) { st.combo++; } else { st.combo = 1; }
            st.lastChopT = now;
            const pts = 30 * st.combo; st.score += pts; playScore(); setScore(st.score);
            hit = true;
          }
          if (st.lives <= 0 && !st.over) {
            st.over = true; playGameOver(); setGameOver(true);
            if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          }
        }
      });
      if (!hit) st.combo = 0;
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.timer++;
      // spawn
      const spawnRate = Math.max(15, 40 - Math.floor(st.score / 200));
      if (st.timer % spawnRate === 0) {
        const isBomb = Math.random() < 0.15;
        st.targets.push({
          x: 40 + Math.random() * (W - 80), y: 40 + Math.random() * (H - 100),
          emoji: isBomb ? "💣" : FRUITS[Math.floor(Math.random() * FRUITS.length)],
          bomb: isBomb, spawnT: st.timer, lifespan: 60 + Math.random() * 40, chopped: false
        });
      }
      // expire
      st.targets.forEach(t => {
        if (!t.chopped && !t.bomb && st.timer - t.spawnT > t.lifespan) { t.chopped = true; playHit(); st.lives--; st.combo = 0; }
      });
      if (st.lives <= 0 && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }
      st.targets = st.targets.filter(t => !t.chopped || st.timer - t.spawnT < t.lifespan + 15);

      // draw
      ctx.fillStyle = "#1a1a2e"; ctx.fillRect(0, 0, W, H);
      st.targets.forEach(t => {
        const age = st.timer - t.spawnT; const pct = age / t.lifespan;
        if (t.chopped) {
          ctx.globalAlpha = Math.max(0, 1 - (age - t.lifespan) / 15);
          ctx.font = "32px sans-serif"; ctx.fillText(t.bomb ? "💥" : "✖️", t.x - 14, t.y + 10);
          ctx.globalAlpha = 1;
        } else {
          // shrink ring timer
          if (!t.bomb) {
            ctx.strokeStyle = pct > 0.7 ? "#ff5252" : "#4caf50"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(t.x, t.y, 22, -Math.PI / 2, -Math.PI / 2 + (1 - pct) * Math.PI * 2); ctx.stroke();
          }
          ctx.font = "32px sans-serif"; ctx.fillText(t.emoji, t.x - 14, t.y + 12);
        }
      });
      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 24);
      if (st.combo > 1) { ctx.fillStyle = "#ffd600"; ctx.fillText(`x${st.combo} COMBO!`, W / 2 - 40, 24); }
      ctx.fillStyle = "#fff"; ctx.fillText(`❤️`.repeat(Math.max(0, st.lives)), W - 70, 24);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border bg-background w-full max-w-[500px] aspect-[8/7]" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click fruits fast! Chain chops for combo multiplier!</p>
          <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">START</button>
        </motion.div>
      )}
      {gameOver && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-lg text-foreground">Score: {score}</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
