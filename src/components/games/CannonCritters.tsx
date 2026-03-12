import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

interface Target { x: number; y: number; r: number; hit: boolean }
interface Ball { x: number; y: number; vx: number; vy: number }

const W = 400, H = 300, G = 0.25;

function makeTargets(): Target[] {
  return Array.from({ length: 6 }, (_, i) => ({
    x: 200 + Math.random() * 180, y: 60 + i * 38, r: 12 + Math.random() * 6, hit: false
  }));
}

export default function CannonCritters({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({ targets: makeTargets(), ball: null as Ball | null, angle: -0.7, power: 8, shots: 5, score: 0, over: false, mx: 200, my: 150 });

  const reset = () => {
    s.current = { targets: makeTargets(), ball: null, angle: -0.7, power: 8, shots: 5, score: 0, over: false, mx: 200, my: 150 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();

    const onMove = (e: MouseEvent) => {
      const r = rect();
      st.mx = (e.clientX - r.left) * (W / r.width);
      st.my = (e.clientY - r.top) * (H / r.height);
      st.angle = Math.atan2(st.my - (H - 30), st.mx - 30);
    };
    const onClick = () => {
      if (st.ball || st.shots <= 0) return;
      st.ball = { x: 30, y: H - 30, vx: Math.cos(st.angle) * st.power, vy: Math.sin(st.angle) * st.power };
      st.shots--;
    };
    c.addEventListener("mousemove", onMove); c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      ctx.fillStyle = "#0a0e1a"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#1a3a20"; ctx.fillRect(0, H - 15, W, 15);
      // cannon
      ctx.save(); ctx.translate(30, H - 30); ctx.rotate(st.angle);
      ctx.fillStyle = "#888"; ctx.fillRect(0, -5, 30, 10);
      ctx.restore();
      ctx.fillStyle = "#666"; ctx.beginPath(); ctx.arc(30, H - 30, 12, 0, Math.PI * 2); ctx.fill();
      // ball
      if (st.ball) {
        st.ball.x += st.ball.vx; st.ball.y += st.ball.vy; st.ball.vy += G;
        ctx.fillStyle = "#ffcc00"; ctx.beginPath(); ctx.arc(st.ball.x, st.ball.y, 6, 0, Math.PI * 2); ctx.fill();
        // hit targets
        st.targets.forEach(t => {
          if (!t.hit && Math.hypot(st.ball!.x - t.x, st.ball!.y - t.y) < t.r + 6) {
            t.hit = true; st.score += 150; playScore(); setScore(st.score);
          }
        });
        if (st.ball.y > H || st.ball.x > W || st.ball.x < 0) st.ball = null;
      }
      // targets
      st.targets.forEach(t => {
        if (t.hit) return;
        ctx.fillStyle = "#ff5555"; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "10px monospace"; ctx.fillText("🐷", t.x - 6, t.y + 4);
      });
      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 20); ctx.fillText(`Shots: ${st.shots}`, 10, 38);
      // end check
      const allHit = st.targets.every(t => t.hit);
      if (!st.ball && (st.shots <= 0 || allHit) && !st.over) {
        if (allHit) st.score += 500;
        st.over = true; setScore(st.score); playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousemove", onMove); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border bg-background w-full max-w-[500px] aspect-[4/3]" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Aim cannon with mouse, click to fire!</p>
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
