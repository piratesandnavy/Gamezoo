import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playBounce, playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 380, H = 450, G = 0.2, BR = 7;

interface Bumper { x: number; y: number; r: number; type: "bounce" | "score" | "multi"; hit: number }
interface Ball { x: number; y: number; vx: number; vy: number }

function makeBumpers(): Bumper[] {
  const b: Bumper[] = [];
  for (let row = 0; row < 7; row++) {
    const count = row % 2 === 0 ? 5 : 4;
    const offset = row % 2 === 0 ? 45 : 75;
    for (let c = 0; c < count; c++) {
      const rng = Math.random();
      b.push({
        x: offset + c * 70, y: 110 + row * 42,
        r: 14 + Math.random() * 4,
        type: rng < 0.12 ? "multi" : rng < 0.35 ? "score" : "bounce",
        hit: 0
      });
    }
  }
  return b;
}

export default function BounceBlitz({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    bumpers: makeBumpers(), ball: null as Ball | null, aimX: W / 2, aimAngle: 0,
    shots: 10, score: 0, over: false, multi: 1
  });

  const reset = () => {
    s.current = { bumpers: makeBumpers(), ball: null, aimX: W / 2, aimAngle: 0, shots: 10, score: 0, over: false, multi: 1 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();

    const onMove = (e: MouseEvent) => {
      if (st.ball) return;
      const r = rect(); const mx = (e.clientX - r.left) * (W / r.width); const my = (e.clientY - r.top) * (H / r.height);
      st.aimAngle = Math.atan2(my - 30, mx - W / 2);
      st.aimAngle = Math.max(-1.2, Math.min(1.2, st.aimAngle));
    };
    const onClick = () => {
      if (st.ball || st.shots <= 0) return;
      const power = 5;
      st.ball = { x: W / 2, y: 30, vx: Math.cos(st.aimAngle) * power, vy: Math.sin(st.aimAngle) * power };
      st.shots--; st.multi = 1;
    };
    c.addEventListener("mousemove", onMove); c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      ctx.fillStyle = "#1a0a2e"; ctx.fillRect(0, 0, W, H);

      // launcher
      if (!st.ball) {
        ctx.save(); ctx.translate(W / 2, 30); ctx.rotate(st.aimAngle);
        ctx.fillStyle = "#aaa"; ctx.fillRect(0, -4, 35, 8);
        ctx.restore();
        ctx.fillStyle = "#666"; ctx.beginPath(); ctx.arc(W / 2, 30, 10, 0, Math.PI * 2); ctx.fill();
      }

      // ball
      if (st.ball) {
        st.ball.vy += G; st.ball.x += st.ball.vx; st.ball.y += st.ball.vy;
        st.ball.vx *= 0.999;
        if (st.ball.x < BR) { st.ball.x = BR; st.ball.vx = Math.abs(st.ball.vx) * 0.85; }
        if (st.ball.x > W - BR) { st.ball.x = W - BR; st.ball.vx = -Math.abs(st.ball.vx) * 0.85; }

        // bumper collisions
        st.bumpers.forEach(b => {
          const dist = Math.hypot(st.ball!.x - b.x, st.ball!.y - b.y);
          if (dist < b.r + BR) {
            b.hit = 10;
            const nx = (st.ball!.x - b.x) / dist; const ny = (st.ball!.y - b.y) / dist;
            const dot = st.ball!.vx * nx + st.ball!.vy * ny;
            const bounceFactor = b.type === "bounce" ? 1.8 : 1.4;
            st.ball!.vx -= bounceFactor * dot * nx; st.ball!.vy -= bounceFactor * dot * ny;
            st.ball!.x = b.x + nx * (b.r + BR + 1); st.ball!.y = b.y + ny * (b.r + BR + 1);
            if (b.type === "multi") { st.multi = Math.min(5, st.multi + 1); st.score += 10 * st.multi; }
            else if (b.type === "score") st.score += 50 * st.multi;
            else st.score += 15 * st.multi;
            playScore(); setScore(st.score);
          }
          if (b.hit > 0) b.hit--;
        });

        if (st.ball.y > H + 20) {
          st.ball = null;
          if (st.shots <= 0 && !st.over) {
            st.over = true; playGameOver(); setGameOver(true);
            if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          }
        }

        if (st.ball) { ctx.fillStyle = "#ff5252"; ctx.beginPath(); ctx.arc(st.ball.x, st.ball.y, BR, 0, Math.PI * 2); ctx.fill(); }
      }

      // bumpers
      st.bumpers.forEach(b => {
        const glow = b.hit > 0;
        ctx.fillStyle = b.type === "multi" ? (glow ? "#fff176" : "#ffd600") : b.type === "score" ? (glow ? "#81d4fa" : "#2196f3") : (glow ? "#e0e0e0" : "#7e57c2");
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
        if (glow) { ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 2; ctx.stroke(); }
        if (b.type === "multi") { ctx.fillStyle = "#333"; ctx.font = "bold 9px monospace"; ctx.fillText("x", b.x - 3, b.y + 3); }
      });

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 13px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 20);
      ctx.fillText(`Balls: ${st.shots}`, W - 85, 20);
      if (st.multi > 1) { ctx.fillStyle = "#ffd600"; ctx.fillText(`x${st.multi}`, W / 2 - 10, 20); }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousemove", onMove); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[475px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Aim with mouse, click to launch! Hit bumpers for combos!</p>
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
