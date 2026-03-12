import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 300, H = 500;

interface Block { x: number; y: number; w: number; h: number; falling: boolean; vy: number }

export default function TowerRise({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    tower: [] as Block[], craneX: 0, craneDir: 1, dropping: null as Block | null,
    score: 0, over: false, speed: 2, blockW: 80, scrollY: 0,
    colors: ["#e91e63", "#9c27b0", "#3f51b5", "#009688", "#ff9800", "#795548", "#607d8b", "#f44336"]
  });

  const reset = () => {
    s.current = { tower: [], craneX: 0, craneDir: 1, dropping: null, score: 0, over: false, speed: 2, blockW: 80, scrollY: 0, colors: s.current.colors };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onClick = () => {
      if (st.dropping || st.over) return;
      st.dropping = { x: st.craneX, y: 30 + st.scrollY, w: st.blockW, h: 25, falling: true, vy: 0 };
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      // crane movement
      if (!st.dropping) {
        st.craneX += st.speed * st.craneDir;
        if (st.craneX + st.blockW > W) st.craneDir = -1;
        if (st.craneX < 0) st.craneDir = 1;
      }

      // dropping block
      if (st.dropping) {
        st.dropping.vy += 0.3;
        st.dropping.y += st.dropping.vy;

        // landing target
        const landY = st.tower.length === 0 ? H - 25 : st.tower[st.tower.length - 1].y - 25;

        if (st.dropping.y >= landY) {
          st.dropping.y = landY;
          st.dropping.falling = false;

          // check alignment with previous
          if (st.tower.length > 0) {
            const prev = st.tower[st.tower.length - 1];
            const overlap = Math.min(st.dropping.x + st.dropping.w, prev.x + prev.w) - Math.max(st.dropping.x, prev.x);
            if (overlap <= 0) {
              st.over = true; playGameOver(); setGameOver(true);
              if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
              st.dropping = null;
              return;
            }
            st.blockW = Math.max(20, overlap);
          }

          st.tower.push({ ...st.dropping });
          st.score += 10;
          st.speed = Math.min(5, 2 + st.tower.length * 0.15);
          playScore(); setScore(st.score);
          st.dropping = null;

          // scroll
          if (st.tower.length > 15) st.scrollY = -(st.tower.length - 15) * 25;
        }
      }

      // draw
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#1a237e"); grad.addColorStop(0.7, "#283593"); grad.addColorStop(1, "#4e342e");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      // ground
      ctx.fillStyle = "#5d4037"; ctx.fillRect(0, H - 5, W, 5);

      // tower
      st.tower.forEach((b, i) => {
        const sy = b.y + st.scrollY;
        if (sy < -30 || sy > H + 30) return;
        ctx.fillStyle = st.colors[i % st.colors.length];
        ctx.fillRect(b.x, sy, b.w, b.h - 2);
        ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.fillRect(b.x, sy + b.h - 4, b.w, 2);
      });

      // dropping
      if (st.dropping) {
        const sy = st.dropping.y + st.scrollY;
        ctx.fillStyle = st.colors[st.tower.length % st.colors.length];
        ctx.fillRect(st.dropping.x, sy, st.dropping.w, st.dropping.h - 2);
      }

      // crane indicator
      if (!st.dropping && !st.over) {
        const craneY = 20;
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.fillRect(st.craneX, craneY, st.blockW, 25);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(st.craneX, craneY, st.blockW, 25);
        // drop line
        ctx.strokeStyle = "rgba(255,255,255,0.1)"; ctx.setLineDash([3, 5]);
        ctx.beginPath(); ctx.moveTo(st.craneX + st.blockW / 2, craneY + 25); ctx.lineTo(st.craneX + st.blockW / 2, H); ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = "#fff"; ctx.font = "bold 22px monospace"; ctx.fillText(`${st.score}`, W / 2 - 15, 18);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[375px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click to drop blocks! Build the tallest tower! 🏗️</p>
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
