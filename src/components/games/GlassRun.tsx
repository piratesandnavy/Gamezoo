import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playJump, playScore } from "@/lib/game-sounds";

const W = 400, H = 260;

interface Plat { x: number; y: number; w: number; breaking: boolean; breakTimer: number }

export default function GlassRun({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    px: 60, py: H / 2, vy: 0, onPlat: false,
    plats: [] as Plat[],
    score: 0, over: false, timer: 0, speed: 4, distance: 0, shatter: [] as { x: number; y: number; vx: number; vy: number; life: number }[]
  });

  const initPlats = () => {
    const p: Plat[] = [];
    let x = 0;
    for (let i = 0; i < 12; i++) {
      const w = 50 + Math.random() * 60;
      const y = H * 0.4 + Math.random() * (H * 0.4);
      p.push({ x, y, w, breaking: false, breakTimer: 0 });
      x += w + 30 + Math.random() * 40;
    }
    return p;
  };

  const reset = () => {
    const p = initPlats();
    s.current = { px: 60, py: p[0].y - 16, vy: 0, onPlat: true, plats: p, score: 0, over: false, timer: 0, speed: 4, distance: 0, shatter: [] };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    if (st.plats.length === 0) { st.plats = initPlats(); st.py = st.plats[0].y - 16; }

    const onClick = () => { if (!st.over && st.onPlat) { playJump(); st.vy = -7; st.onPlat = false; } };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.timer++; st.distance += st.speed * 0.1;

      st.vy += 0.3; st.py += st.vy;
      st.plats.forEach(p => { p.x -= st.speed; });

      // spawn
      const last = st.plats[st.plats.length - 1];
      if (last && last.x + last.w < W + 50) {
        const w = 40 + Math.random() * 60;
        const y = H * 0.3 + Math.random() * (H * 0.45);
        const gap = 30 + Math.random() * 45 + Math.min(st.distance * 0.2, 25);
        st.plats.push({ x: last.x + last.w + gap, y, w, breaking: false, breakTimer: 0 });
      }

      // collision
      st.onPlat = false;
      if (st.vy >= 0) {
        st.plats.forEach(p => {
          if (!p.breaking && st.px + 10 > p.x && st.px - 4 < p.x + p.w && st.py + 16 > p.y && st.py + 16 < p.y + 10) {
            st.py = p.y - 16; st.vy = 0; st.onPlat = true;
            p.breaking = true; p.breakTimer = 40; // starts cracking
          }
        });
      }

      // break platforms
      st.plats.forEach(p => {
        if (p.breaking) {
          p.breakTimer--;
          if (p.breakTimer <= 0) {
            // shatter effect
            for (let i = 0; i < 6; i++) {
              st.shatter.push({ x: p.x + Math.random() * p.w, y: p.y, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 2, life: 30 });
            }
            p.x = -999; p.w = 0;
          }
        }
      });
      st.plats = st.plats.filter(p => p.x + p.w > -10 && p.x !== -999);

      // shatter particles
      st.shatter.forEach(sh => { sh.x += sh.vx - st.speed * 0.3; sh.y += sh.vy; sh.vy += 0.15; sh.life--; });
      st.shatter = st.shatter.filter(sh => sh.life > 0);

      if (st.py > H + 20) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      st.speed = 4 + st.distance * 0.003;
      if (st.timer % 6 === 0) { st.score++; playScore(); setScore(st.score); }

      // draw - minimal white
      ctx.fillStyle = "#f5f5f5"; ctx.fillRect(0, 0, W, H);

      // platforms
      st.plats.forEach(p => {
        if (p.x + p.w < 0 || p.x > W) return;
        const cracking = p.breaking && p.breakTimer < 30;
        ctx.fillStyle = cracking ? `rgba(200,200,255,${p.breakTimer / 40})` : "rgba(180,200,255,0.6)";
        ctx.fillRect(p.x, p.y, p.w, 6);
        // glass shine
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.fillRect(p.x + 4, p.y + 1, p.w * 0.3, 2);
        if (cracking) {
          ctx.strokeStyle = "rgba(100,100,150,0.5)"; ctx.lineWidth = 1;
          for (let i = 0; i < 3; i++) {
            const cx = p.x + Math.random() * p.w;
            ctx.beginPath(); ctx.moveTo(cx, p.y); ctx.lineTo(cx + (Math.random() - 0.5) * 10, p.y + 6); ctx.stroke();
          }
        }
        // shadow
        ctx.fillStyle = "rgba(0,0,0,0.05)"; ctx.fillRect(p.x + 3, p.y + 8, p.w - 6, 3);
      });

      // shatter
      st.shatter.forEach(sh => {
        ctx.fillStyle = `rgba(180,200,255,${sh.life / 30})`;
        ctx.fillRect(sh.x, sh.y, 4, 4);
      });

      // player
      if (!st.over) {
        ctx.font = "18px sans-serif"; ctx.fillText(st.onPlat ? "🏃" : "💨", st.px - 8, st.py + 16);
      }

      ctx.fillStyle = "#333"; ctx.font = "bold 14px monospace";
      ctx.fillText(`${st.score}`, W / 2 - 10, 22);
      ctx.fillText(`${Math.floor(st.distance)}m`, W - 55, 22);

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
          <p className="text-muted-foreground text-sm">Click to jump between glass platforms! They shatter after you land! 💨</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">RUN!</button>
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
