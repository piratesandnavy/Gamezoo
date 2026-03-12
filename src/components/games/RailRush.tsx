import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playJump, playScore } from "@/lib/game-sounds";

const W = 350, H = 450;
const LANES = 3;

interface Obstacle { x: number; lane: number; type: "train" | "barrier" | "taxi" }
interface Coin { x: number; lane: number; collected: boolean; y: number }
interface Powerup { x: number; lane: number; type: "magnet" | "boost"; collected: boolean }

export default function RailRush({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    lane: 1, playerY: H - 80, vy: 0, jumping: false, rolling: false,
    obstacles: [] as Obstacle[], coins: [] as Coin[], powerups: [] as Powerup[],
    score: 0, over: false, timer: 0, speed: 5, distance: 0, magnetTimer: 0, boostTimer: 0
  });

  const reset = () => {
    s.current = { lane: 1, playerY: H - 80, vy: 0, jumping: false, rolling: false, obstacles: [], coins: [], powerups: [], score: 0, over: false, timer: 0, speed: 5, distance: 0, magnetTimer: 0, boostTimer: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const laneW = W / LANES;

    const onClick = (e: MouseEvent) => {
      if (st.over) return;
      const r = c.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width;
      const my = (e.clientY - r.top) / r.height;
      if (my < 0.3) { if (!st.jumping) { st.jumping = true; playJump(); st.vy = -9; st.rolling = false; } }
      else if (my > 0.7) { st.rolling = true; setTimeout(() => { st.rolling = false; }, 500); }
      else if (mx < 0.33) { st.lane = Math.max(0, st.lane - 1); }
      else if (mx > 0.66) { st.lane = Math.min(2, st.lane + 1); }
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.timer++; st.distance += st.speed * 0.1;
      if (st.magnetTimer > 0) st.magnetTimer--;
      if (st.boostTimer > 0) { st.boostTimer--; st.speed = 8; } else { st.speed = 5 + st.distance * 0.003; }

      // jump
      if (st.jumping) {
        st.vy += 0.45; st.playerY += st.vy;
        if (st.playerY >= H - 80) { st.playerY = H - 80; st.jumping = false; st.vy = 0; }
      }

      const ph = st.rolling ? 15 : 30;

      // spawn
      if (st.timer % Math.max(16, 35 - Math.floor(st.distance / 25)) === 0) {
        const lane = Math.floor(Math.random() * LANES);
        const types: ("train" | "barrier" | "taxi")[] = ["train", "barrier", "taxi"];
        st.obstacles.push({ x: -50, lane, type: types[Math.floor(Math.random() * types.length)] });
      }
      if (st.timer % 12 === 0) {
        st.coins.push({ x: -30, lane: Math.floor(Math.random() * LANES), collected: false, y: 0 });
      }
      if (st.timer % 180 === 0) {
        st.powerups.push({ x: -30, lane: Math.floor(Math.random() * LANES), type: Math.random() < 0.5 ? "magnet" : "boost", collected: false });
      }

      // move everything toward player (scrolling down)
      st.obstacles.forEach(o => { o.x += st.speed; });
      st.coins.forEach(co => { co.x += st.speed; });
      st.powerups.forEach(p => { p.x += st.speed; });
      st.obstacles = st.obstacles.filter(o => o.x < H + 50);
      st.coins = st.coins.filter(co => co.x < H + 50);
      st.powerups = st.powerups.filter(p => p.x < H + 50);

      // collision (using x as vertical scroll position)
      const playerScreenY = st.playerY;
      st.obstacles.forEach(o => {
        const oy = o.x; // vertical position
        if (Math.abs(oy - playerScreenY) < 25 && o.lane === st.lane) {
          if (o.type === "barrier" && !st.jumping) {
            if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
          } else if (o.type === "train" && !st.rolling && !st.jumping) {
            if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
          } else if (o.type === "taxi") {
            if (!st.jumping && !st.rolling) {
              if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
            }
          }
        }
      });

      st.coins.forEach(co => {
        if (co.collected) return;
        const cy = co.x;
        const magnetRange = st.magnetTimer > 0 ? 80 : 25;
        if (Math.abs(cy - playerScreenY) < magnetRange && (st.magnetTimer > 0 || co.lane === st.lane)) {
          co.collected = true; st.score += 15; playScore(); setScore(st.score);
        }
      });
      st.powerups.forEach(p => {
        if (p.collected) return;
        if (Math.abs(p.x - playerScreenY) < 25 && p.lane === st.lane) {
          p.collected = true;
          if (p.type === "magnet") st.magnetTimer = 300;
          else st.boostTimer = 180;
        }
      });

      if (st.timer % 10 === 0) { st.score++; setScore(st.score); }

      // draw
      ctx.fillStyle = "#263238"; ctx.fillRect(0, 0, W, H);

      // rails
      for (let i = 0; i <= LANES; i++) {
        ctx.strokeStyle = "rgba(255,255,255,0.15)"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(i * laneW, 0); ctx.lineTo(i * laneW, H); ctx.stroke();
      }
      // scrolling ties
      for (let i = 0; i < 20; i++) {
        const ty = ((i * 30 + st.timer * st.speed * 0.5) % H);
        ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.fillRect(0, ty, W, 2);
      }

      // obstacles
      st.obstacles.forEach(o => {
        const oy = o.x;
        if (oy < -30 || oy > H + 30) return;
        const ox = o.lane * laneW + laneW / 2;
        if (o.type === "train") { ctx.fillStyle = "#1565c0"; ctx.fillRect(ox - 20, oy - 20, 40, 40); ctx.fillStyle = "#90caf9"; ctx.fillRect(ox - 15, oy - 10, 12, 8); ctx.fillRect(ox + 3, oy - 10, 12, 8); }
        else if (o.type === "barrier") { ctx.fillStyle = "#f44336"; ctx.fillRect(ox - 25, oy - 5, 50, 10); ctx.fillStyle = "#fff"; ctx.fillRect(ox - 20, oy - 3, 8, 6); ctx.fillRect(ox - 5, oy - 3, 8, 6); ctx.fillRect(ox + 10, oy - 3, 8, 6); }
        else { ctx.fillStyle = "#ffd600"; ctx.fillRect(ox - 15, oy - 15, 30, 30); ctx.fillStyle = "#333"; ctx.font = "8px monospace"; ctx.fillText("TAXI", ox - 10, oy + 3); }
      });

      // coins
      st.coins.forEach(co => {
        if (co.collected) return;
        const cx = co.lane * laneW + laneW / 2;
        ctx.fillStyle = "#ffd600"; ctx.beginPath(); ctx.arc(cx, co.x, 6, 0, Math.PI * 2); ctx.fill();
      });

      // powerups
      st.powerups.forEach(p => {
        if (p.collected) return;
        const px = p.lane * laneW + laneW / 2;
        ctx.font = "16px sans-serif"; ctx.fillText(p.type === "magnet" ? "🧲" : "⚡", px - 8, p.x + 6);
      });

      // player
      if (!st.over) {
        const px = st.lane * laneW + laneW / 2;
        ctx.font = st.rolling ? "20px sans-serif" : "26px sans-serif";
        ctx.fillText(st.rolling ? "🛹" : "🏄", px - 13, playerScreenY + 10);
        if (st.magnetTimer > 0) {
          ctx.strokeStyle = "rgba(255,215,0,0.3)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(px, playerScreenY, 30, 0, Math.PI * 2); ctx.stroke();
        }
      }

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 14px monospace";
      ctx.fillText(`${st.score}`, W / 2 - 12, 25);
      ctx.fillText(`${Math.floor(st.distance)}m`, W - 60, 25);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[438px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Swipe lanes, jump barriers, roll under trains! Collect coins & powerups! 🏄</p>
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
