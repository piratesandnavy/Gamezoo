import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 320, H = 500;

interface Ring { y: number; gapStart: number; gapSize: number; color: string }

export default function SpiralDrop({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    ballX: W / 2, ballY: 60, ballR: 8, vy: 0, dropping: false,
    rings: [] as Ring[], score: 0, over: false, scrollY: 0, speed: 1.5,
    colors: ["#ff5252", "#ff9800", "#4caf50", "#2196f3", "#9c27b0", "#e91e63"]
  });

  const reset = () => {
    const rings: Ring[] = [];
    for (let i = 0; i < 30; i++) {
      rings.push({
        y: 150 + i * 70,
        gapStart: Math.random() * Math.PI * 2,
        gapSize: 0.8 + Math.random() * 0.4,
        color: ["#ff5252", "#ff9800", "#4caf50", "#2196f3", "#9c27b0"][i % 5]
      });
    }
    s.current = { ballX: W / 2, ballY: 60, ballR: 8, vy: 0, dropping: false, rings, score: 0, over: false, scrollY: 0, speed: 1.5, colors: s.current.colors };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onClick = () => { st.dropping = !st.dropping; };
    c.addEventListener("click", onClick);

    let raf: number; let t = 0;
    const loop = () => {
      t++;
      ctx.fillStyle = "#1a1a2e"; ctx.fillRect(0, 0, W, H);

      // ball physics
      if (st.dropping) {
        st.vy = Math.min(st.vy + 0.15, 5);
      } else {
        st.vy = 0;
        // rotate around
        st.ballX = W / 2 + Math.cos(t * 0.04) * 80;
      }
      st.ballY += st.vy;

      // scroll camera
      if (st.ballY - st.scrollY > 200) {
        st.scrollY = st.ballY - 200;
      }

      // ring collisions & drawing
      const ringR = 90;
      st.rings.forEach((ring) => {
        const screenY = ring.y - st.scrollY;
        if (screenY < -40 || screenY > H + 40) return;

        // draw ring segments
        const segments = 24;
        const gapStart = ring.gapStart + t * 0.01;
        for (let i = 0; i < segments; i++) {
          const a1 = (i / segments) * Math.PI * 2;
          const a2 = ((i + 1) / segments) * Math.PI * 2;
          // check if in gap
          let inGap = false;
          const mid = a1 + (a2 - a1) / 2;
          const normMid = ((mid % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const normGap = ((gapStart % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          let diff = Math.abs(normMid - normGap);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < ring.gapSize / 2) inGap = true;

          if (!inGap) {
            ctx.strokeStyle = ring.color; ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.arc(W / 2, screenY, ringR, a1, a2);
            ctx.stroke();
          }
        }

        // collision check
        if (st.dropping && Math.abs(st.ballY - ring.y) < 6) {
          const ballAngle = Math.atan2(st.ballX - W / 2, 0);
          const dx = st.ballX - W / 2;
          const distFromCenter = Math.abs(dx);
          if (distFromCenter > ringR - 15 && distFromCenter < ringR + 15) {
            // check if ball is in gap
            const bAngle = Math.atan2(0, dx) + Math.PI / 2;
            const normB = ((bAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
            const normG = ((gapStart % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
            let d = Math.abs(normB - normG);
            if (d > Math.PI) d = Math.PI * 2 - d;
            if (d >= ring.gapSize / 2) {
              // hit ring - game over
              if (!st.over) {
                st.over = true; playGameOver(); setGameOver(true);
                if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
              }
            }
          }
        }

        // passed ring = score
        if (st.ballY > ring.y + 10 && ring.y > st.scrollY - 100) {
          // only count once by moving ring far
          if (ring.y > 0) {
            st.score += 10; playScore(); setScore(st.score);
            ring.y = -9999;
          }
        }
      });

      // spawn more rings
      const maxY = Math.max(...st.rings.map(r => r.y));
      if (maxY - st.scrollY < H + 200) {
        for (let i = 0; i < 5; i++) {
          st.rings.push({
            y: maxY + 70 * (i + 1),
            gapStart: Math.random() * Math.PI * 2,
            gapSize: Math.max(0.5, 0.9 - st.score * 0.003),
            color: st.colors[Math.floor(Math.random() * st.colors.length)]
          });
        }
      }

      // ball
      const ballScreenY = st.ballY - st.scrollY;
      ctx.fillStyle = "#ffd600"; ctx.beginPath(); ctx.arc(st.ballX, ballScreenY, st.ballR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke();

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 16px monospace";
      ctx.fillText(`${st.score}`, W / 2 - 10, 30);
      ctx.fillStyle = "#999"; ctx.font = "11px monospace";
      ctx.fillText(st.dropping ? "TAP to orbit" : "TAP to drop", W / 2 - 40, H - 15);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[400px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Tap to drop through the gaps! Don't hit the rings! 🌀</p>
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
