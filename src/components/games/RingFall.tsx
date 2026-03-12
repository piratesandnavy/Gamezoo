import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playBounce, playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 320, H = 500;

interface Platform { y: number; x: number; w: number; safe: boolean }

export default function RingFall({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    ballX: W / 2, ballY: 50, ballR: 8, vy: 0, onPlatform: false,
    platforms: [] as Platform[], score: 0, over: false, scrollY: 0, tilt: 0
  });

  const makePlatforms = () => {
    const p: Platform[] = [];
    for (let i = 0; i < 40; i++) {
      p.push({
        y: 120 + i * 55,
        x: 30 + Math.random() * (W - 120),
        w: 60 + Math.random() * 40,
        safe: Math.random() > 0.2
      });
    }
    return p;
  };

  const reset = () => {
    s.current = { ballX: W / 2, ballY: 50, ballR: 8, vy: 0, onPlatform: false, platforms: makePlatforms(), score: 0, over: false, scrollY: 0, tilt: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();

    const onMove = (e: MouseEvent) => {
      const r = rect(); st.tilt = ((e.clientX - r.left) / r.width - 0.5) * 6;
    };
    c.addEventListener("mousemove", onMove);

    let raf: number;
    const loop = () => {
      st.vy += 0.12;
      st.ballY += st.vy;
      st.ballX += st.tilt;
      st.ballX = Math.max(st.ballR, Math.min(W - st.ballR, st.ballX));

      if (st.ballY - st.scrollY > 180) st.scrollY = st.ballY - 180;

      // platform collision
      st.onPlatform = false;
      st.platforms.forEach(p => {
        if (st.vy > 0 && st.ballY + st.ballR >= p.y && st.ballY + st.ballR <= p.y + 12 && st.ballX > p.x && st.ballX < p.x + p.w) {
          if (!p.safe) {
            if (!st.over) {
              st.over = true; playGameOver(); setGameOver(true);
              if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
            }
          } else {
            st.vy = -3.5;
            st.onPlatform = true;
            if (p.y > 0) { st.score += 5; playScore(); setScore(st.score); p.y = -9999; }
          }
        }
      });

      // fell off screen top
      if (st.ballY - st.scrollY < -50 && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      // spawn more
      const maxY = Math.max(...st.platforms.filter(p => p.y > 0).map(p => p.y), st.scrollY);
      if (maxY - st.scrollY < H + 300) {
        for (let i = 0; i < 8; i++) {
          st.platforms.push({
            y: maxY + 55 * (i + 1), x: 30 + Math.random() * (W - 120),
            w: Math.max(40, 65 - st.score * 0.3), safe: Math.random() > 0.15 + st.score * 0.002
          });
        }
      }

      // draw
      ctx.fillStyle = "#0f0f23"; ctx.fillRect(0, 0, W, H);
      st.platforms.forEach(p => {
        const sy = p.y - st.scrollY;
        if (sy < -20 || sy > H + 20 || p.y < 0) return;
        ctx.fillStyle = p.safe ? "#4caf50" : "#f44336";
        ctx.fillRect(p.x, sy, p.w, 8);
        ctx.fillStyle = p.safe ? "#388e3c" : "#c62828";
        ctx.fillRect(p.x, sy + 6, p.w, 2);
      });

      const bsy = st.ballY - st.scrollY;
      ctx.fillStyle = "#ffd600"; ctx.beginPath(); ctx.arc(st.ballX, bsy, st.ballR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,214,0,0.3)"; ctx.lineWidth = 3; ctx.stroke();

      ctx.fillStyle = "#fff"; ctx.font = "bold 18px monospace"; ctx.fillText(`${st.score}`, W / 2 - 12, 30);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousemove", onMove); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[400px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Move mouse to tilt! Bounce on green, avoid red! ⬇️</p>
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
