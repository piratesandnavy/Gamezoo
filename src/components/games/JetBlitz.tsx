import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 400, H = 300;

interface Zapper { x: number; y1: number; y2: number }
interface Coin { x: number; y: number; collected: boolean }

export default function JetBlitz({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    y: H / 2, vy: 0, thrust: false,
    zappers: [] as Zapper[], coins: [] as Coin[],
    score: 0, over: false, timer: 0, speed: 3, distance: 0
  });

  const reset = () => {
    s.current = { y: H / 2, vy: 0, thrust: false, zappers: [], coins: [], score: 0, over: false, timer: 0, speed: 3, distance: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onDown = () => { st.thrust = true; };
    const onUp = () => { st.thrust = false; };
    c.addEventListener("mousedown", onDown); c.addEventListener("mouseup", onUp);
    c.addEventListener("touchstart", onDown); c.addEventListener("touchend", onUp);

    let raf: number;
    const loop = () => {
      st.timer++; st.distance += st.speed * 0.1;

      if (st.thrust) st.vy -= 0.6; else st.vy += 0.35;
      st.vy = Math.max(-5, Math.min(4, st.vy));
      st.y += st.vy;
      if (st.y < 10) { st.y = 10; st.vy = 0; }
      if (st.y > H - 20) { st.y = H - 20; st.vy = 0; }

      // spawn
      if (st.timer % Math.max(25, 50 - Math.floor(st.distance / 20)) === 0) {
        const y1 = 20 + Math.random() * (H - 100);
        const gap = 60 + Math.random() * 30;
        st.zappers.push({ x: W + 10, y1, y2: y1 + gap });
      }
      if (st.timer % 15 === 0) {
        st.coins.push({ x: W + 10, y: 30 + Math.random() * (H - 60), collected: false });
      }

      st.zappers.forEach(z => { z.x -= st.speed; });
      st.coins.forEach(co => { co.x -= st.speed; });
      st.zappers = st.zappers.filter(z => z.x > -20);
      st.coins = st.coins.filter(co => co.x > -20);

      // collision with zappers (hit if NOT in gap)
      st.zappers.forEach(z => {
        if (z.x > 30 && z.x < 55) {
          if (st.y < z.y1 || st.y + 16 > z.y2) {
            // near the zapper bar
            if (Math.abs(z.x - 40) < 12) {
              if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
            }
          }
        }
      });

      st.coins.forEach(co => {
        if (!co.collected && Math.hypot(40 - co.x, st.y + 8 - co.y) < 16) {
          co.collected = true; st.score += 25; playScore(); setScore(st.score);
        }
      });

      st.speed = 3 + st.distance * 0.003;
      if (st.timer % 8 === 0) { st.score++; setScore(st.score); }

      // draw
      ctx.fillStyle = "#1a1a2e"; ctx.fillRect(0, 0, W, H);

      // lab background
      for (let i = 0; i < 8; i++) {
        const bx = ((i * 80 - st.timer * 0.3) % (W + 160) + W + 160) % (W + 160) - 80;
        ctx.fillStyle = "rgba(255,255,255,0.03)"; ctx.fillRect(bx, 0, 1, H);
      }

      // floor & ceiling
      ctx.fillStyle = "#333"; ctx.fillRect(0, 0, W, 5); ctx.fillRect(0, H - 5, W, 5);

      // zappers
      st.zappers.forEach(z => {
        ctx.fillStyle = "#ff1744";
        ctx.fillRect(z.x - 3, 5, 6, z.y1 - 5);
        ctx.fillRect(z.x - 3, z.y2, 6, H - 5 - z.y2);
        // nodes
        ctx.fillStyle = "#ffeb3b";
        ctx.beginPath(); ctx.arc(z.x, z.y1, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(z.x, z.y2, 5, 0, Math.PI * 2); ctx.fill();
        // electric effect
        ctx.strokeStyle = `rgba(255,23,68,${0.3 + Math.sin(st.timer * 0.3) * 0.2})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(z.x, z.y1);
        for (let j = 0; j < 4; j++) {
          ctx.lineTo(z.x + (Math.random() - 0.5) * 12, z.y1 + (z.y2 - z.y1) * (j + 1) / 5);
        }
        ctx.lineTo(z.x, z.y2); ctx.stroke();
      });

      // coins
      st.coins.forEach(co => {
        if (co.collected) return;
        ctx.fillStyle = "#ffd600"; ctx.beginPath(); ctx.arc(co.x, co.y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ff8f00"; ctx.font = "bold 7px monospace"; ctx.fillText("$", co.x - 3, co.y + 3);
      });

      // player
      if (!st.over) {
        ctx.font = "20px sans-serif";
        ctx.fillText("🚀", 30, st.y + 16);
        // thrust particles
        if (st.thrust) {
          for (let i = 0; i < 3; i++) {
            ctx.fillStyle = `rgba(255,${150 + Math.random() * 100},0,${0.5 + Math.random() * 0.3})`;
            ctx.beginPath();
            ctx.arc(28 - Math.random() * 12, st.y + 14 + (Math.random() - 0.5) * 8, 2 + Math.random() * 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.fillStyle = "#fff"; ctx.font = "bold 13px monospace";
      ctx.fillText(`${st.score}`, W / 2 - 10, 20);
      ctx.fillText(`${Math.floor(st.distance)}m`, W - 55, 20);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mouseup", onUp); c.removeEventListener("touchstart", onDown); c.removeEventListener("touchend", onUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[500px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Hold to thrust, release to fall! Dodge zappers, collect coins! 🚀</p>
          <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">LAUNCH!</button>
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
