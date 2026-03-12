import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 350, H = 350;

interface Ring { radius: number; gapAngle: number; gapSize: number; speed: number }

export default function VortexRun({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    playerAngle: -Math.PI / 2, playerRadius: 140,
    rings: [] as Ring[], score: 0, over: false, timer: 0, shrinkSpeed: 0.5
  });

  const reset = () => {
    const rings: Ring[] = [];
    for (let i = 0; i < 6; i++) {
      rings.push({ radius: 50 + i * 20, gapAngle: Math.random() * Math.PI * 2, gapSize: 0.7 + Math.random() * 0.4, speed: (Math.random() - 0.5) * 0.03 });
    }
    s.current = { playerAngle: -Math.PI / 2, playerRadius: 140, rings, score: 0, over: false, timer: 0, shrinkSpeed: 0.5 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const CX = W / 2, CY = H / 2;

    const onMove = (e: MouseEvent) => {
      if (st.over) return;
      const r = c.getBoundingClientRect();
      const mx = (e.clientX - r.left) * (W / r.width) - CX;
      const my = (e.clientY - r.top) * (H / r.height) - CY;
      st.playerAngle = Math.atan2(my, mx);
    };
    c.addEventListener("mousemove", onMove);

    let raf: number;
    const loop = () => {
      st.timer++;
      const hue = (st.timer * 0.8) % 360;

      // shrink player radius toward center
      st.playerRadius -= st.shrinkSpeed * 0.02;
      if (st.playerRadius < 15) st.playerRadius = 15;

      // rotate rings
      st.rings.forEach(r => { r.gapAngle += r.speed; });

      // collision check - is player on a ring?
      st.rings.forEach((ring, i) => {
        if (Math.abs(st.playerRadius - ring.radius) < 6) {
          let pAngle = ((st.playerAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          let gAngle = ((ring.gapAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          let diff = Math.abs(pAngle - gAngle);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff >= ring.gapSize / 2 && !st.over) {
            st.over = true; playGameOver(); setGameOver(true);
            if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          }
        }
      });

      // pass through ring = score
      st.rings = st.rings.filter(ring => {
        if (st.playerRadius < ring.radius - 8) {
          st.score += 15; playScore(); setScore(st.score);
          return false;
        }
        return true;
      });

      // spawn new rings
      if (st.rings.length < 5) {
        const maxR = Math.max(30, ...st.rings.map(r => r.radius));
        for (let i = 0; i < 3; i++) {
          st.rings.push({
            radius: maxR + 25 * (i + 1),
            gapAngle: Math.random() * Math.PI * 2,
            gapSize: Math.max(0.35, 0.8 - st.score * 0.005),
            speed: (Math.random() - 0.5) * (0.03 + st.score * 0.001)
          });
        }
        st.playerRadius = Math.max(...st.rings.map(r => r.radius)) + 20;
      }

      st.shrinkSpeed = 0.5 + st.score * 0.01;

      // draw
      ctx.fillStyle = `hsl(${hue}, 15%, 6%)`; ctx.fillRect(0, 0, W, H);

      // vortex effect
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = `hsla(${(hue + i * 30) % 360}, 30%, 15%, 0.2)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 4; a += 0.1) {
          const r = 10 + a * 15 + i * 5;
          const x = CX + Math.cos(a + st.timer * 0.01 + i) * r;
          const y = CY + Math.sin(a + st.timer * 0.01 + i) * r;
          a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // rings
      st.rings.forEach((ring) => {
        const segments = 30;
        for (let i = 0; i < segments; i++) {
          const a1 = (i / segments) * Math.PI * 2;
          const mid = a1 + Math.PI / segments;
          let normMid = ((mid % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          let gA = ((ring.gapAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          let diff = Math.abs(normMid - gA);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < ring.gapSize / 2) continue;

          const a2 = ((i + 1) / segments) * Math.PI * 2;
          ctx.strokeStyle = `hsl(${(hue + ring.radius * 2) % 360}, 65%, 55%)`; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(CX, CY, ring.radius, a1, a2); ctx.stroke();
        }
      });

      // player
      const px = CX + Math.cos(st.playerAngle) * st.playerRadius;
      const py = CY + Math.sin(st.playerAngle) * st.playerRadius;
      ctx.fillStyle = "#fff";
      ctx.shadowColor = `hsl(${hue}, 80%, 70%)`; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;

      // center point
      ctx.fillStyle = `hsl(${hue}, 50%, 50%)`; ctx.beginPath(); ctx.arc(CX, CY, 6, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = "#fff"; ctx.font = "bold 20px monospace"; ctx.fillText(`${st.score}`, CX - 12, 25);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousemove", onMove); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[438px]" style={{ aspectRatio: "1" }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Move mouse to orbit! Slip through the gaps as you're pulled inward! 🌀</p>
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
