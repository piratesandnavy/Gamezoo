import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 400, H = 300;

interface Laser { x: number; y: number; w: number; vertical: boolean }
interface Gem { x: number; y: number; collected: boolean; color: string }

export default function ThrustRun({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    y: H / 2, vy: 0, thrust: false,
    lasers: [] as Laser[], gems: [] as Gem[],
    score: 0, over: false, timer: 0, speed: 3.5, distance: 0, shield: 0
  });

  const reset = () => {
    s.current = { y: H / 2, vy: 0, thrust: false, lasers: [], gems: [], score: 0, over: false, timer: 0, speed: 3.5, distance: 0, shield: 0 };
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
      if (st.shield > 0) st.shield--;

      if (st.thrust) st.vy -= 0.55; else st.vy += 0.3;
      st.vy = Math.max(-5, Math.min(4, st.vy));
      st.y += st.vy;
      if (st.y < 15) { st.y = 15; st.vy = 0; }
      if (st.y > H - 25) { st.y = H - 25; st.vy = 0; }

      // spawn lasers
      if (st.timer % Math.max(20, 45 - Math.floor(st.distance / 15)) === 0) {
        if (Math.random() < 0.5) {
          // horizontal laser
          const y = 30 + Math.random() * (H - 60);
          st.lasers.push({ x: W + 10, y, w: 50 + Math.random() * 40, vertical: false });
        } else {
          // vertical laser gap
          const y = Math.random() * (H - 80);
          st.lasers.push({ x: W + 10, y, w: 20, vertical: true });
        }
      }
      if (st.timer % 12 === 0) {
        const colors = ["#e040fb", "#00e5ff", "#76ff03"];
        st.gems.push({ x: W + 10, y: 30 + Math.random() * (H - 60), collected: false, color: colors[Math.floor(Math.random() * colors.length)] });
      }

      st.lasers.forEach(l => { l.x -= st.speed; });
      st.gems.forEach(g => { g.x -= st.speed; });
      st.lasers = st.lasers.filter(l => l.x > -60);
      st.gems = st.gems.filter(g => g.x > -20);

      // collision
      if (st.shield <= 0) {
        st.lasers.forEach(l => {
          if (l.vertical) {
            if (l.x > 30 && l.x < 55) {
              // gap in middle
              const gapY = l.y + 30, gapH = 50;
              if (st.y < gapY || st.y + 16 > gapY + gapH) {
                if (Math.abs(l.x - 40) < 10) {
                  if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
                }
              }
            }
          } else {
            if (l.x < 55 && l.x + l.w > 30 && Math.abs(st.y + 8 - l.y) < 10) {
              if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
            }
          }
        });
      }

      st.gems.forEach(g => {
        if (!g.collected && Math.hypot(40 - g.x, st.y + 8 - g.y) < 16) {
          g.collected = true;
          if (g.color === "#e040fb") { st.score += 50; st.shield = 120; }
          else st.score += 20;
          playScore(); setScore(st.score);
        }
      });

      st.speed = 3.5 + st.distance * 0.003;
      if (st.timer % 8 === 0) { st.score++; setScore(st.score); }

      // draw
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#0d0221"); grad.addColorStop(1, "#1a0533");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      // stars
      for (let i = 0; i < 20; i++) {
        const sx = ((i * 37 + st.timer * 0.2) % W);
        ctx.fillStyle = `rgba(255,255,255,${0.2 + (i % 3) * 0.15})`;
        ctx.fillRect(sx, (i * 19) % H, 1, 1);
      }

      // lasers
      st.lasers.forEach(l => {
        if (l.vertical) {
          const gapY = l.y + 30, gapH = 50;
          ctx.fillStyle = "#ff1744"; ctx.globalAlpha = 0.8;
          ctx.fillRect(l.x - 2, 0, 4, gapY);
          ctx.fillRect(l.x - 2, gapY + gapH, 4, H - gapY - gapH);
          ctx.globalAlpha = 0.2;
          ctx.fillRect(l.x - 8, 0, 16, gapY);
          ctx.fillRect(l.x - 8, gapY + gapH, 16, H - gapY - gapH);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = "#ff1744"; ctx.globalAlpha = 0.8;
          ctx.fillRect(l.x, l.y - 2, l.w, 4);
          ctx.globalAlpha = 0.2;
          ctx.fillRect(l.x, l.y - 6, l.w, 12);
          ctx.globalAlpha = 1;
        }
      });

      // gems
      st.gems.forEach(g => {
        if (g.collected) return;
        ctx.fillStyle = g.color; ctx.globalAlpha = 0.9;
        ctx.beginPath();
        const gx = g.x, gy = g.y;
        ctx.moveTo(gx, gy - 7); ctx.lineTo(gx + 7, gy); ctx.lineTo(gx, gy + 7); ctx.lineTo(gx - 7, gy);
        ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 1;
      });

      // player
      if (!st.over) {
        if (st.shield > 0) {
          ctx.strokeStyle = "rgba(224,64,251,0.4)"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(40, st.y + 8, 14, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.font = "18px sans-serif"; ctx.fillText("🛩️", 28, st.y + 16);
        if (st.thrust) {
          for (let i = 0; i < 3; i++) {
            ctx.fillStyle = `rgba(0,229,255,${0.4 + Math.random() * 0.3})`;
            ctx.beginPath(); ctx.arc(26 - Math.random() * 10, st.y + 12 + (Math.random() - 0.5) * 8, 1.5 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      ctx.fillStyle = "#fff"; ctx.font = "bold 13px monospace";
      ctx.fillText(`${st.score}`, W / 2 - 10, 18);
      ctx.fillText(`${Math.floor(st.distance)}m`, W - 55, 18);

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
          <p className="text-muted-foreground text-sm">Hold to thrust through space! Dodge lasers, grab gems for shields! 🛩️</p>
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
