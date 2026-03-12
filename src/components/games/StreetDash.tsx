import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playJump, playScore } from "@/lib/game-sounds";

const W = 380, H = 420;

interface Obstacle { x: number; y: number; w: number; h: number; type: "car" | "sign" | "hydrant" }
interface Coin { x: number; y: number; collected: boolean }

export default function StreetDash({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    playerX: 80, playerY: H - 55, vy: 0, onGround: true,
    obstacles: [] as Obstacle[], coins: [] as Coin[],
    score: 0, over: false, timer: 0, speed: 4.5, distance: 0
  });

  const reset = () => {
    s.current = { playerX: 80, playerY: H - 55, vy: 0, onGround: true, obstacles: [], coins: [], score: 0, over: false, timer: 0, speed: 4.5, distance: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const ground = H - 35;

    const onClick = () => {
      if (st.over) return;
      if (st.onGround) { playJump(); st.vy = -8.5; st.onGround = false; }
      else if (st.vy > -2) { playJump(); st.vy = -6; } // double jump
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.timer++; st.distance += st.speed * 0.1;
      st.vy += 0.38; st.playerY += st.vy;
      if (st.playerY >= ground - 20) { st.playerY = ground - 20; st.vy = 0; st.onGround = true; }

      // spawn
      if (st.timer % Math.max(18, 40 - Math.floor(st.distance / 20)) === 0) {
        const rng = Math.random();
        if (rng < 0.4) st.obstacles.push({ x: W + 20, y: ground - 32, w: 35, h: 32, type: "car" });
        else if (rng < 0.7) st.obstacles.push({ x: W + 20, y: ground - 45, w: 12, h: 45, type: "sign" });
        else st.obstacles.push({ x: W + 20, y: ground - 18, w: 14, h: 18, type: "hydrant" });
      }
      if (st.timer % 18 === 0) st.coins.push({ x: W + 20, y: ground - 30 - Math.random() * 60, collected: false });

      st.obstacles.forEach(o => { o.x -= st.speed; });
      st.coins.forEach(co => { co.x -= st.speed; });
      st.obstacles = st.obstacles.filter(o => o.x > -50);
      st.coins = st.coins.filter(co => co.x > -50);

      st.obstacles.forEach(o => {
        if (st.playerX + 16 > o.x && st.playerX < o.x + o.w && st.playerY + 20 > o.y && st.playerY < o.y + o.h) {
          if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
        }
      });
      st.coins.forEach(co => {
        if (!co.collected && Math.hypot(st.playerX + 8 - co.x, st.playerY + 10 - co.y) < 18) {
          co.collected = true; st.score += 20; playScore(); setScore(st.score);
        }
      });

      st.speed = 4.5 + st.distance * 0.004;
      if (st.timer % 10 === 0) { st.score++; setScore(st.score); }

      // draw
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.6);
      skyGrad.addColorStop(0, "#e3f2fd"); skyGrad.addColorStop(1, "#bbdefb");
      ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, H);

      // buildings
      for (let i = 0; i < 10; i++) {
        const bx = ((i * 55 - st.timer * 0.5) % (W + 110) + W + 110) % (W + 110) - 55;
        const bh = 50 + (i * 23) % 80;
        ctx.fillStyle = `hsl(${200 + i * 15}, 20%, ${70 + (i % 3) * 5}%)`;
        ctx.fillRect(bx, ground - bh, 45, bh);
        // windows
        ctx.fillStyle = "rgba(255,255,255,0.4)";
        for (let wy = ground - bh + 8; wy < ground - 5; wy += 12) {
          for (let wx = bx + 5; wx < bx + 40; wx += 12) {
            ctx.fillRect(wx, wy, 6, 6);
          }
        }
      }

      // road
      ctx.fillStyle = "#424242"; ctx.fillRect(0, ground, W, H - ground);
      ctx.fillStyle = "#616161"; ctx.fillRect(0, ground - 2, W, 4);
      // road lines
      for (let i = 0; i < 15; i++) {
        const lx = ((i * 40 - st.timer * st.speed * 0.5) % (W + 80) + W + 80) % (W + 80) - 40;
        ctx.fillStyle = "#ffd600"; ctx.fillRect(lx, ground + 12, 20, 3);
      }

      // obstacles
      st.obstacles.forEach(o => {
        if (o.type === "car") {
          ctx.fillStyle = ["#e53935", "#1e88e5", "#43a047"][st.timer % 3 === 0 ? 0 : st.timer % 3 === 1 ? 1 : 2];
          ctx.fillRect(o.x, o.y, o.w, o.h);
          ctx.fillStyle = "#90caf9"; ctx.fillRect(o.x + 5, o.y + 3, 10, 8);
          ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(o.x + 6, o.y + o.h, 4, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(o.x + o.w - 6, o.y + o.h, 4, 0, Math.PI * 2); ctx.fill();
        } else if (o.type === "sign") {
          ctx.fillStyle = "#9e9e9e"; ctx.fillRect(o.x + 4, o.y + 15, 4, o.h - 15);
          ctx.fillStyle = "#f44336"; ctx.beginPath(); ctx.arc(o.x + 6, o.y + 10, 10, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.font = "bold 8px sans-serif"; ctx.fillText("!", o.x + 3, o.y + 13);
        } else {
          ctx.fillStyle = "#f44336"; ctx.fillRect(o.x, o.y + 5, o.w, o.h - 5);
          ctx.fillStyle = "#b71c1c"; ctx.beginPath(); ctx.arc(o.x + 7, o.y + 5, 7, 0, Math.PI * 2); ctx.fill();
        }
      });

      st.coins.forEach(co => {
        if (co.collected) return;
        ctx.fillStyle = "#ffd600"; ctx.beginPath(); ctx.arc(co.x, co.y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ff8f00"; ctx.font = "bold 8px monospace"; ctx.fillText("$", co.x - 3, co.y + 3);
      });

      // player
      if (!st.over) {
        ctx.font = "24px sans-serif";
        ctx.fillText(st.onGround ? "🛹" : "🤸", st.playerX - 4, st.playerY + 20);
      }

      ctx.fillStyle = "#333"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 22);
      ctx.fillText(`${Math.floor(st.distance)}m`, W - 60, 22);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[475px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click to jump (double-jump!)! Dodge cars and collect coins! 🛹</p>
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
