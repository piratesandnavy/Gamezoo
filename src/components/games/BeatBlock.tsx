import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playJump, playScore } from "@/lib/game-sounds";

const W = 400, H = 300;

interface Obstacle { x: number; y: number; w: number; h: number; type: "low" | "high" }

export default function BeatBlock({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    playerX: 80, playerY: H - 50, vy: 0, onGround: true, ducking: false,
    obstacles: [] as Obstacle[], score: 0, over: false, timer: 0, speed: 3.5, pulseT: 0
  });

  const reset = () => {
    s.current = { playerX: 80, playerY: H - 50, vy: 0, onGround: true, ducking: false, obstacles: [], score: 0, over: false, timer: 0, speed: 3.5, pulseT: 0 };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onDown = (e: MouseEvent) => {
      if (st.over) return;
      const r = c.getBoundingClientRect();
      const my = (e.clientY - r.top) * (H / r.height);
      if (my < H / 2 && st.onGround) { playJump(); st.vy = -8; st.onGround = false; st.ducking = false; }
      else { st.ducking = true; }
    };
    const onUp = () => { st.ducking = false; };
    c.addEventListener("mousedown", onDown); c.addEventListener("mouseup", onUp);

    let raf: number;
    const loop = () => {
      st.timer++; st.pulseT++;
      const ground = H - 50;

      st.vy += 0.38; st.playerY += st.vy;
      if (st.playerY >= ground) { st.playerY = ground; st.vy = 0; st.onGround = true; }

      const ph = st.ducking ? 10 : 20;

      // spawn
      if (st.timer % Math.max(25, 55 - Math.floor(st.score / 4)) === 0) {
        const type = Math.random() < 0.4 ? "high" : "low";
        if (type === "low") st.obstacles.push({ x: W + 10, y: ground - 2, w: 20, h: 28, type: "low" });
        else st.obstacles.push({ x: W + 10, y: ground - 35, w: 30, h: 12, type: "high" });
      }

      st.speed = 3.5 + st.score * 0.07;
      st.obstacles.forEach(o => { o.x -= st.speed; });
      st.obstacles = st.obstacles.filter(o => o.x > -40);

      // collision
      const px = st.playerX, py = st.playerY + (20 - ph);
      st.obstacles.forEach(o => {
        const oy = o.type === "low" ? o.y - o.h : o.y;
        if (px + 16 > o.x && px < o.x + o.w && py + ph > oy && py < oy + o.h) {
          if (!st.over) {
            st.over = true; playGameOver(); setGameOver(true);
            if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          }
        }
      });

      if (st.timer % 8 === 0 && !st.over) { st.score++; playScore(); setScore(st.score); }

      // draw - pulsing background
      const pulse = Math.sin(st.pulseT * 0.08) * 0.5 + 0.5;
      ctx.fillStyle = `rgb(${15 + pulse * 10}, ${5 + pulse * 5}, ${25 + pulse * 15})`; ctx.fillRect(0, 0, W, H);

      // beat bars at bottom
      for (let i = 0; i < 20; i++) {
        const bh = (Math.sin(st.pulseT * 0.12 + i * 0.5) * 0.5 + 0.5) * 15;
        ctx.fillStyle = `hsla(${280 + i * 5}, 70%, 60%, 0.3)`;
        ctx.fillRect(i * 20, H - bh, 18, bh);
      }

      // ground line
      ctx.strokeStyle = "#9c27b0"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, ground + 18); ctx.lineTo(W, ground + 18); ctx.stroke();

      // obstacles
      st.obstacles.forEach(o => {
        if (o.type === "low") {
          ctx.fillStyle = "#e91e63";
          ctx.beginPath(); ctx.moveTo(o.x + o.w / 2, o.y - o.h); ctx.lineTo(o.x, o.y); ctx.lineTo(o.x + o.w, o.y); ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = "#ff9800"; ctx.fillRect(o.x, o.y, o.w, o.h);
          ctx.strokeStyle = "#ffc107"; ctx.lineWidth = 1; ctx.strokeRect(o.x, o.y, o.w, o.h);
        }
      });

      // player
      if (!st.over) {
        ctx.fillStyle = "#7c4dff";
        const py2 = st.playerY + (20 - ph);
        ctx.fillRect(px, py2, 16, ph);
        ctx.strokeStyle = "#b388ff"; ctx.lineWidth = 1.5; ctx.strokeRect(px, py2, 16, ph);
        // glow
        ctx.shadowColor = "#7c4dff"; ctx.shadowBlur = 10;
        ctx.fillRect(px, py2, 16, ph);
        ctx.shadowBlur = 0;
      }

      ctx.fillStyle = "#fff"; ctx.font = "bold 18px monospace"; ctx.fillText(`${st.score}`, W / 2 - 12, 28);
      ctx.fillStyle = "#999"; ctx.font = "10px monospace";
      ctx.fillText("↑ jump  ↓ duck", W / 2 - 40, H - 5);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mouseup", onUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[500px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click top to jump, bottom to duck! Dodge to the beat! 🎵</p>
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
