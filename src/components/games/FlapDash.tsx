import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";

const W = 300, H = 450, G = 0.35, FLAP = -5.5;

interface Pipe { x: number; gapY: number; gapH: number; passed: boolean }

export default function FlapDash({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    birdY: H / 2, vy: 0, birdX: 70, pipes: [] as Pipe[],
    score: 0, over: false, timer: 0, birdAngle: 0
  });

  const reset = () => {
    s.current = { birdY: H / 2, vy: 0, birdX: 70, pipes: [], score: 0, over: false, timer: 0, birdAngle: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onClick = () => { if (!st.over) st.vy = FLAP; };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.timer++;
      st.vy += G; st.birdY += st.vy;
      st.birdAngle = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, st.vy * 0.08));

      // spawn pipes
      if (st.timer % 90 === 0) {
        const gapH = Math.max(90, 130 - st.score * 2);
        st.pipes.push({ x: W + 20, gapY: 80 + Math.random() * (H - 200), gapH, passed: false });
      }

      // move pipes
      const speed = 2 + st.score * 0.05;
      st.pipes.forEach(p => { p.x -= speed; });
      st.pipes = st.pipes.filter(p => p.x > -60);

      // collision
      const br = 12;
      st.pipes.forEach(p => {
        if (st.birdX + br > p.x && st.birdX - br < p.x + 40) {
          if (st.birdY - br < p.gapY || st.birdY + br > p.gapY + p.gapH) {
            if (!st.over) { st.over = true; setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
          }
        }
        if (!p.passed && p.x + 40 < st.birdX) { p.passed = true; st.score++; setScore(st.score); }
      });

      // floor/ceiling
      if (st.birdY > H - 20 || st.birdY < 10) {
        if (!st.over) { st.over = true; setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
      }

      // draw - sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#4fc3f7"); grad.addColorStop(0.7, "#81d4fa"); grad.addColorStop(1, "#a5d6a7");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      // ground
      ctx.fillStyle = "#8d6e63"; ctx.fillRect(0, H - 20, W, 20);
      ctx.fillStyle = "#a5d6a7"; ctx.fillRect(0, H - 25, W, 5);

      // pipes
      st.pipes.forEach(p => {
        // top pipe
        ctx.fillStyle = "#43a047"; ctx.fillRect(p.x, 0, 40, p.gapY);
        ctx.fillStyle = "#2e7d32"; ctx.fillRect(p.x - 3, p.gapY - 15, 46, 15);
        // bottom pipe
        ctx.fillStyle = "#43a047"; ctx.fillRect(p.x, p.gapY + p.gapH, 40, H - p.gapY - p.gapH);
        ctx.fillStyle = "#2e7d32"; ctx.fillRect(p.x - 3, p.gapY + p.gapH, 46, 15);
      });

      // bird
      ctx.save(); ctx.translate(st.birdX, st.birdY); ctx.rotate(st.birdAngle);
      ctx.fillStyle = "#ffd600"; ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(6, -3, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(7, -3, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff5722"; ctx.beginPath(); ctx.moveTo(12, 1); ctx.lineTo(20, 0); ctx.lineTo(12, 4); ctx.fill();
      // wing
      ctx.fillStyle = "#ffb300";
      const wingY = Math.sin(st.timer * 0.3) * 3;
      ctx.beginPath(); ctx.ellipse(-5, 4 + wingY, 8, 5, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // score
      ctx.fillStyle = "#fff"; ctx.font = "bold 28px monospace";
      ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.lineWidth = 3;
      ctx.strokeText(`${st.score}`, W / 2 - 10, 50);
      ctx.fillText(`${st.score}`, W / 2 - 10, 50);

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
          <p className="text-muted-foreground text-sm">Click to flap! Navigate through the pipes! 🐤</p>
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
