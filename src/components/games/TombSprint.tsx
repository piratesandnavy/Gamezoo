import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playJump, playScore } from "@/lib/game-sounds";

const W = 380, H = 400;

interface Obstacle { x: number; y: number; w: number; h: number; type: "barrier" | "train" | "cone" }
interface Coin { x: number; y: number; collected: boolean }

export default function TombSprint({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    playerX: 80, playerY: H - 60, vy: 0, onGround: true, ducking: false,
    obstacles: [] as Obstacle[], coins: [] as Coin[],
    score: 0, over: false, timer: 0, speed: 4, distance: 0
  });

  const reset = () => {
    s.current = { playerX: 80, playerY: H - 60, vy: 0, onGround: true, ducking: false, obstacles: [], coins: [], score: 0, over: false, timer: 0, speed: 4, distance: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const ground = H - 40;

    const onDown = (e: MouseEvent) => {
      if (st.over) return;
      const r = c.getBoundingClientRect();
      const my = (e.clientY - r.top) / r.height;
      if (my < 0.5 && st.onGround) { playJump(); st.vy = -8; st.onGround = false; st.ducking = false; }
      else if (my >= 0.5) { st.ducking = true; }
    };
    const onUp = () => { st.ducking = false; };
    c.addEventListener("mousedown", onDown); c.addEventListener("mouseup", onUp);

    let raf: number;
    const loop = () => {
      st.timer++; st.distance += st.speed * 0.1;

      // physics
      st.vy += 0.4; st.playerY += st.vy;
      if (st.playerY >= ground - 20) { st.playerY = ground - 20; st.vy = 0; st.onGround = true; }

      const ph = st.ducking ? 12 : 24;
      const pw = 16;

      // spawn
      if (st.timer % Math.max(18, 45 - Math.floor(st.distance / 20)) === 0) {
        const rng = Math.random();
        if (rng < 0.4) st.obstacles.push({ x: W + 20, y: ground - 30, w: 25, h: 30, type: "barrier" });
        else if (rng < 0.7) st.obstacles.push({ x: W + 20, y: ground - 50, w: 40, h: 15, type: "train" });
        else st.obstacles.push({ x: W + 20, y: ground - 22, w: 15, h: 22, type: "cone" });
      }
      if (st.timer % 20 === 0) st.coins.push({ x: W + 20, y: ground - 40 - Math.random() * 50, collected: false });

      st.obstacles.forEach(o => { o.x -= st.speed; });
      st.coins.forEach(co => { co.x -= st.speed; });
      st.obstacles = st.obstacles.filter(o => o.x > -50);
      st.coins = st.coins.filter(co => co.x > -50);

      // collision
      const py2 = st.playerY + (24 - ph);
      st.obstacles.forEach(o => {
        if (st.playerX + pw > o.x && st.playerX < o.x + o.w && py2 + ph > o.y && py2 < o.y + o.h) {
          if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
        }
      });
      st.coins.forEach(co => {
        if (!co.collected && Math.hypot(st.playerX + 8 - co.x, st.playerY - co.y) < 20) {
          co.collected = true; st.score += 30; playScore(); setScore(st.score);
        }
      });

      st.speed = 4 + st.distance * 0.004;
      if (st.timer % 12 === 0) { st.score++; setScore(st.score); }

      // draw
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, "#ff6f00"); skyGrad.addColorStop(0.4, "#ff8f00"); skyGrad.addColorStop(0.6, "#ffb300"); skyGrad.addColorStop(1, "#5d4037");
      ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, H);

      // buildings silhouette
      for (let i = 0; i < 12; i++) {
        const bx = ((i * 45 - st.timer * 0.3) % (W + 90) + W + 90) % (W + 90) - 45;
        const bh = 40 + (i * 17) % 60;
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.fillRect(bx, ground - bh, 35, bh);
      }

      // ground
      ctx.fillStyle = "#5d4037"; ctx.fillRect(0, ground, W, H - ground);
      ctx.fillStyle = "#795548"; ctx.fillRect(0, ground - 2, W, 4);

      // obstacles
      st.obstacles.forEach(o => {
        if (o.type === "barrier") {
          ctx.fillStyle = "#f44336"; ctx.fillRect(o.x, o.y, o.w, o.h);
          ctx.fillStyle = "#fff"; ctx.fillRect(o.x, o.y + 8, o.w, 4); ctx.fillRect(o.x, o.y + 18, o.w, 4);
        } else if (o.type === "train") {
          ctx.fillStyle = "#1565c0"; ctx.fillRect(o.x, o.y, o.w, o.h);
          ctx.fillStyle = "#1976d2"; ctx.fillRect(o.x + 2, o.y + 2, o.w - 4, o.h - 4);
        } else {
          ctx.fillStyle = "#ff9800"; ctx.beginPath();
          ctx.moveTo(o.x + o.w / 2, o.y); ctx.lineTo(o.x, o.y + o.h); ctx.lineTo(o.x + o.w, o.y + o.h);
          ctx.closePath(); ctx.fill();
        }
      });

      // coins
      st.coins.forEach(co => {
        if (co.collected) return;
        ctx.font = "16px sans-serif"; ctx.fillText("🪙", co.x - 8, co.y + 6);
      });

      // player
      if (!st.over) {
        ctx.font = "24px sans-serif";
        const emoji = st.ducking ? "🧎" : st.onGround ? "🏃" : "🤸";
        ctx.fillText(emoji, st.playerX - 4, py2 + ph);
      }

      ctx.fillStyle = "#fff"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 22);
      ctx.fillText(`${Math.floor(st.distance)}m`, W - 60, 22);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mouseup", onUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[475px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click top to jump, bottom to duck! Sprint through the city! 🏃</p>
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
