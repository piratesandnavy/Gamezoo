import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playBounce, playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 450, H = 300;

function genHills(offset: number): number[] {
  const pts: number[] = [];
  for (let x = 0; x <= W + 100; x += 2) {
    const nx = (x + offset) * 0.008;
    const y = H * 0.5 + Math.sin(nx * 3) * 50 + Math.sin(nx * 7) * 25 + Math.cos(nx * 1.5) * 40;
    pts.push(Math.min(H - 10, Math.max(80, y)));
  }
  return pts;
}

export default function HillGlider({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    px: 80, py: 100, vy: 0, speed: 2, offset: 0, score: 0, over: false,
    touching: false, grounded: false
  });

  const reset = () => {
    s.current = { px: 80, py: 100, vy: 0, speed: 2, offset: 0, score: 0, over: false, touching: false, grounded: false };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onDown = () => { st.touching = true; };
    const onUp = () => { st.touching = false; };
    c.addEventListener("mousedown", onDown); c.addEventListener("mouseup", onUp);
    window.addEventListener("keydown", (e) => { if (e.key === " ") { e.preventDefault(); st.touching = true; } });
    window.addEventListener("keyup", (e) => { if (e.key === " ") st.touching = false; });

    let raf: number;
    const loop = () => {
      const hills = genHills(st.offset);
      const groundY = hills[Math.floor(st.px / 2)] || H - 20;

      // gravity
      if (st.touching) st.vy += 0.35; // dive down
      else st.vy += 0.15; // gentle gravity

      st.py += st.vy;

      // ground collision
      st.grounded = false;
      if (st.py >= groundY - 8) {
        st.py = groundY - 8;
        st.grounded = true;
        // slope-based physics
        const nextY = hills[Math.floor(st.px / 2) + 2] || groundY;
        const slope = (nextY - groundY) / 4;
        if (slope > 0.1) {
          // going downhill - gain speed!
          st.vy = Math.min(slope * 2, 0);
          st.speed = Math.min(8, st.speed + 0.08);
        } else if (slope < -0.2) {
          // going uphill - lose speed
          st.speed = Math.max(1, st.speed - 0.06);
          if (st.speed < 1.5 && !st.over) {
            st.over = true; playGameOver(); setGameOver(true);
            if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          }
        }
        // bounce if diving into downhill
        if (st.touching && slope > 0.05) {
          st.vy = -3 - slope * 3;
          st.speed = Math.min(8, st.speed + 0.15);
          st.py = groundY - 10;
        }
      } else {
        st.speed = Math.max(1.5, st.speed - 0.003);
      }

      st.offset += st.speed;
      st.score = Math.floor(st.offset / 20);
      playScore(); setScore(st.score);

      // draw sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      const time = (st.offset * 0.0003) % 1;
      if (time < 0.5) { grad.addColorStop(0, "#87ceeb"); grad.addColorStop(1, "#e0f7fa"); }
      else { grad.addColorStop(0, "#ff8a65"); grad.addColorStop(1, "#ffcc80"); }
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      // hills
      ctx.fillStyle = "#4caf50";
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 2) ctx.lineTo(x, hills[Math.floor(x / 2)] || H);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      // darker under-hills
      ctx.fillStyle = "#388e3c";
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 2) ctx.lineTo(x, (hills[Math.floor(x / 2)] || H) + 15);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      // bird player
      ctx.save(); ctx.translate(st.px, st.py);
      const angle = Math.atan2(st.vy, st.speed);
      ctx.rotate(angle * 0.5);
      ctx.font = "20px sans-serif"; ctx.fillText("🐦", -10, 7);
      ctx.restore();

      // speed indicator
      ctx.fillStyle = "#fff"; ctx.font = "bold 13px monospace";
      ctx.fillText(`${st.score}m`, 10, 22);
      ctx.fillStyle = "#333"; ctx.fillRect(W - 80, 10, 60, 8);
      ctx.fillStyle = st.speed > 4 ? "#4caf50" : st.speed > 2 ? "#ffc107" : "#f44336";
      ctx.fillRect(W - 80, 10, (st.speed / 8) * 60, 8);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mouseup", onUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[3/2]" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Hold mouse/SPACE to dive! Time your dives on downhills to gain speed 🐦</p>
          <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">START</button>
        </motion.div>
      )}
      {gameOver && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-lg text-foreground">Distance: {score}m</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
