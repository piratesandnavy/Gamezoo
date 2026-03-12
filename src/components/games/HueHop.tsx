import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 320, H = 500;
const COLORS = ["#f44336", "#4caf50", "#2196f3", "#ff9800"];

interface Platform { y: number; x: number; w: number; color: number }

export default function HueHop({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    ballX: W / 2, ballY: 100, vy: 0, vx: 0, ballColor: 0,
    platforms: [] as Platform[], score: 0, over: false, scrollY: 0
  });

  const makePlats = () => {
    const p: Platform[] = [];
    for (let i = 0; i < 40; i++) {
      p.push({ y: 150 + i * 60, x: 20 + Math.random() * (W - 100), w: 55 + Math.random() * 30, color: Math.floor(Math.random() * COLORS.length) });
    }
    return p;
  };

  const reset = () => {
    s.current = { ballX: W / 2, ballY: 100, vy: 0, vx: 0, ballColor: 0, platforms: makePlats(), score: 0, over: false, scrollY: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();
    let mouseX = W / 2;

    const onMove = (e: MouseEvent) => { const r = rect(); mouseX = (e.clientX - r.left) * (W / r.width); };
    const onClick = () => { st.ballColor = (st.ballColor + 1) % COLORS.length; };
    c.addEventListener("mousemove", onMove); c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.vy += 0.15;
      st.ballX += (mouseX - st.ballX) * 0.08;
      st.ballY += st.vy;
      st.ballX = Math.max(10, Math.min(W - 10, st.ballX));

      if (st.ballY - st.scrollY > 200) st.scrollY = st.ballY - 200;

      // platform collision
      st.platforms.forEach(p => {
        const sy = p.y;
        if (st.vy > 0 && st.ballY + 10 >= sy && st.ballY + 10 <= sy + 10 && st.ballX > p.x - 5 && st.ballX < p.x + p.w + 5) {
          if (st.ballColor === p.color) {
            st.vy = -5;
            st.score += 10; playScore(); setScore(st.score);
            p.y = -9999;
          } else {
            if (!st.over) {
              st.over = true; playGameOver(); setGameOver(true);
              if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
            }
          }
        }
      });

      // fell off
      if (st.ballY - st.scrollY > H + 50 && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      // spawn
      const maxY = Math.max(...st.platforms.filter(p => p.y > 0).map(p => p.y), st.scrollY);
      if (maxY - st.scrollY < H + 400) {
        for (let i = 0; i < 8; i++) {
          st.platforms.push({ y: maxY + 60 * (i + 1), x: 20 + Math.random() * (W - 100), w: Math.max(35, 55 - st.score * 0.2), color: Math.floor(Math.random() * COLORS.length) });
        }
      }

      // draw
      ctx.fillStyle = "#0d0d1a"; ctx.fillRect(0, 0, W, H);

      st.platforms.forEach(p => {
        const sy = p.y - st.scrollY;
        if (sy < -10 || sy > H + 10 || p.y < 0) return;
        ctx.fillStyle = COLORS[p.color]; ctx.fillRect(p.x, sy, p.w, 8);
        ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(p.x, sy + 6, p.w, 2);
      });

      const bsy = st.ballY - st.scrollY;
      ctx.fillStyle = COLORS[st.ballColor];
      ctx.beginPath(); ctx.arc(st.ballX, bsy, 10, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();

      // color selector HUD
      COLORS.forEach((col, i) => {
        ctx.fillStyle = col; ctx.globalAlpha = i === st.ballColor ? 1 : 0.3;
        ctx.beginPath(); ctx.arc(W / 2 - 30 + i * 20, 25, 6, 0, Math.PI * 2); ctx.fill();
        if (i === st.ballColor) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke(); }
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff"; ctx.font = "bold 16px monospace"; ctx.fillText(`${st.score}`, W / 2 - 10, H - 15);
      ctx.fillStyle = "#777"; ctx.font = "10px monospace"; ctx.fillText("click to change color", W / 2 - 60, 45);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousemove", onMove); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[400px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Move mouse to steer, click to switch color! Land on matching platforms! 🌈</p>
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
