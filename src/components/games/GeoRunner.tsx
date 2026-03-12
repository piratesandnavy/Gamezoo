import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playJump, playScore } from "@/lib/game-sounds";

const W = 400, H = 300;

interface Obstacle { x: number; type: "spike" | "block" | "gap"; y: number; w: number; h: number }

export default function GeoRunner({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    playerX: 80, playerY: H - 50, vy: 0, onGround: true,
    obstacles: [] as Obstacle[], score: 0, over: false, timer: 0, speed: 3,
    bgHue: 200, particles: [] as { x: number; y: number; life: number }[]
  });

  const reset = () => {
    s.current = { playerX: 80, playerY: H - 50, vy: 0, onGround: true, obstacles: [], score: 0, over: false, timer: 0, speed: 3, bgHue: 200, particles: [] };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onClick = () => { if (st.onGround && !st.over) { playJump(); st.vy = -7; st.onGround = false; } };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.timer++;
      st.bgHue = (st.bgHue + 0.15) % 360;

      // physics
      st.vy += 0.35; st.playerY += st.vy;
      const ground = H - 50;
      if (st.playerY >= ground) { st.playerY = ground; st.vy = 0; st.onGround = true; }

      // spawn
      if (st.timer % Math.max(30, 60 - Math.floor(st.score / 5)) === 0) {
        const rng = Math.random();
        if (rng < 0.4) {
          st.obstacles.push({ x: W + 20, type: "spike", y: ground - 2, w: 20, h: 30 });
        } else if (rng < 0.7) {
          st.obstacles.push({ x: W + 20, type: "block", y: ground - 25, w: 25, h: 25 });
        } else {
          st.obstacles.push({ x: W + 20, type: "spike", y: ground - 50, w: 20, h: 20 });
          st.obstacles.push({ x: W + 40, type: "spike", y: ground - 2, w: 20, h: 30 });
        }
      }

      st.speed = 3 + st.score * 0.08;
      st.obstacles.forEach(o => { o.x -= st.speed; });
      st.obstacles = st.obstacles.filter(o => o.x > -40);

      // collision
      const px = st.playerX, py = st.playerY, ps = 18;
      st.obstacles.forEach(o => {
        if (px + ps > o.x && px < o.x + o.w && py + ps > o.y && py < o.y + o.h) {
          if (!st.over) {
            st.over = true; playGameOver(); setGameOver(true);
            // death particles
            for (let i = 0; i < 12; i++) st.particles.push({ x: px, y: py, life: 20 + Math.random() * 15 });
            if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          }
        }
      });

      // score by distance
      if (st.timer % 10 === 0 && !st.over) { st.score++; playScore(); setScore(st.score); }

      // draw
      ctx.fillStyle = `hsl(${st.bgHue}, 30%, 12%)`; ctx.fillRect(0, 0, W, H);

      // ground
      ctx.fillStyle = `hsl(${st.bgHue}, 40%, 25%)`; ctx.fillRect(0, ground + 18, W, H - ground);
      ctx.fillStyle = `hsl(${st.bgHue}, 50%, 35%)`; ctx.fillRect(0, ground + 16, W, 3);

      // grid lines (moving)
      ctx.strokeStyle = `hsla(${st.bgHue}, 40%, 30%, 0.3)`; ctx.lineWidth = 1;
      for (let i = 0; i < 15; i++) {
        const lx = ((i * 40 - st.timer * st.speed * 0.5) % (W + 40) + W + 40) % (W + 40) - 20;
        ctx.beginPath(); ctx.moveTo(lx, ground + 18); ctx.lineTo(lx, H); ctx.stroke();
      }

      // obstacles
      st.obstacles.forEach(o => {
        if (o.type === "spike") {
          ctx.fillStyle = `hsl(${(st.bgHue + 120) % 360}, 70%, 55%)`;
          ctx.beginPath(); ctx.moveTo(o.x + o.w / 2, o.y - o.h); ctx.lineTo(o.x, o.y); ctx.lineTo(o.x + o.w, o.y); ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = `hsl(${(st.bgHue + 180) % 360}, 60%, 50%)`;
          ctx.fillRect(o.x, o.y, o.w, o.h);
        }
      });

      // player (cube)
      if (!st.over) {
        const rot = st.onGround ? 0 : st.vy * 0.05;
        ctx.save(); ctx.translate(px + ps / 2, py + ps / 2); ctx.rotate(rot);
        ctx.fillStyle = `hsl(${(st.bgHue + 60) % 360}, 80%, 60%)`;
        ctx.fillRect(-ps / 2, -ps / 2, ps, ps);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.strokeRect(-ps / 2, -ps / 2, ps, ps);
        ctx.restore();
      }

      // particles
      st.particles.forEach(p => {
        p.life--;
        p.x += (Math.random() - 0.5) * 4; p.y += (Math.random() - 0.5) * 4;
        ctx.globalAlpha = p.life / 30;
        ctx.fillStyle = `hsl(${(st.bgHue + 60) % 360}, 80%, 60%)`;
        ctx.fillRect(p.x, p.y, 4, 4);
      });
      ctx.globalAlpha = 1;
      st.particles = st.particles.filter(p => p.life > 0);

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 20px monospace"; ctx.fillText(`${st.score}%`, W / 2 - 20, 30);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[500px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click to jump! Dodge spikes and blocks to the beat! 🟩</p>
          <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">START</button>
        </motion.div>
      )}
      {gameOver && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-lg text-foreground">Score: {score}%</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
