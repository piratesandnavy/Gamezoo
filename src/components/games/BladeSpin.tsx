import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playLevelUp, playScore } from "@/lib/game-sounds";

const W = 350, H = 450;

interface Knife { angle: number; stuck: boolean }

export default function BladeSpin({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    logAngle: 0, logSpeed: 0.015, knives: [] as Knife[],
    throwing: false, throwY: H - 60, throwVY: 0,
    score: 0, over: false, knifeCount: 8, level: 1
  });

  const reset = () => {
    s.current = { logAngle: 0, logSpeed: 0.015, knives: [], throwing: false, throwY: H - 60, throwVY: 0, score: 0, over: false, knifeCount: 8, level: 1 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const CX = W / 2, CY = 160, LOG_R = 55;

    const onClick = () => {
      if (st.throwing || st.over || st.knifeCount <= 0) return;
      st.throwing = true; st.throwY = H - 60; st.throwVY = -8;
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.logAngle += st.logSpeed;

      // throwing knife
      if (st.throwing) {
        st.throwY += st.throwVY;
        if (st.throwY <= CY + LOG_R + 15) {
          // check collision with existing knives
          const newAngle = ((st.logAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const normalizedNew = (Math.PI / 2 - newAngle + Math.PI * 2) % (Math.PI * 2);
          let hit = false;
          for (const k of st.knives) {
            let diff = Math.abs(normalizedNew - k.angle);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff < 0.25) { hit = true; break; }
          }

          if (hit) {
            st.over = true; playGameOver(); setGameOver(true);
            if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          } else {
            st.knives.push({ angle: normalizedNew, stuck: true });
            st.knifeCount--;
            st.score += 10;
            playScore(); setScore(st.score);

            if (st.knifeCount <= 0) {
              // next level
              playLevelUp(); st.level++;
              st.knifeCount = 8 + st.level;
              st.knives = [];
              st.logSpeed = 0.015 + st.level * 0.005;
              // add direction changes
              if (st.level > 2) st.logSpeed *= (Math.random() > 0.5 ? 1 : -1);
              st.score += 50;
              playScore(); setScore(st.score);
            }
          }
          st.throwing = false;
        }
      }

      // draw
      ctx.fillStyle = "#1a1a1a"; ctx.fillRect(0, 0, W, H);

      // log
      ctx.save(); ctx.translate(CX, CY); ctx.rotate(st.logAngle);
      ctx.fillStyle = "#795548"; ctx.beginPath(); ctx.arc(0, 0, LOG_R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5d4037"; ctx.beginPath(); ctx.arc(0, 0, LOG_R - 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#4e342e"; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
      // wood grain
      ctx.strokeStyle = "rgba(62,39,35,0.5)"; ctx.lineWidth = 1;
      for (let i = 20; i < LOG_R; i += 12) { ctx.beginPath(); ctx.arc(0, 0, i, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();

      // stuck knives
      st.knives.forEach(k => {
        const kAngle = k.angle + st.logAngle;
        const kx = CX + Math.cos(kAngle - Math.PI / 2) * (LOG_R + 15);
        const ky = CY + Math.sin(kAngle - Math.PI / 2) * (LOG_R + 15);
        const ex = CX + Math.cos(kAngle - Math.PI / 2) * (LOG_R - 5);
        const ey = CY + Math.sin(kAngle - Math.PI / 2) * (LOG_R - 5);
        ctx.strokeStyle = "#bdbdbd"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.fillStyle = "#f44336"; ctx.beginPath(); ctx.arc(kx, ky, 4, 0, Math.PI * 2); ctx.fill();
      });

      // throwing knife
      if (!st.throwing && !st.over) {
        ctx.strokeStyle = "#e0e0e0"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(CX, H - 70); ctx.lineTo(CX, H - 40); ctx.stroke();
        ctx.fillStyle = "#f44336"; ctx.beginPath(); ctx.arc(CX, H - 70, 5, 0, Math.PI * 2); ctx.fill();
      }
      if (st.throwing) {
        ctx.strokeStyle = "#e0e0e0"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(CX, st.throwY); ctx.lineTo(CX, st.throwY + 25); ctx.stroke();
        ctx.fillStyle = "#f44336"; ctx.beginPath(); ctx.arc(CX, st.throwY, 5, 0, Math.PI * 2); ctx.fill();
      }

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 18px monospace"; ctx.fillText(`${st.score}`, W / 2 - 15, 30);
      ctx.fillStyle = "#999"; ctx.font = "12px monospace";
      ctx.fillText(`🔪 ${st.knifeCount}`, 15, 30);
      ctx.fillText(`Lv ${st.level}`, W - 55, 30);

      // remaining knives indicator
      for (let i = 0; i < Math.min(st.knifeCount, 12); i++) {
        ctx.fillStyle = "#bbb"; ctx.fillRect(W / 2 - 60 + i * 10, H - 20, 3, 15);
      }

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
          <p className="text-muted-foreground text-sm">Click to throw knives at the spinning log! Don't hit other knives! 🔪</p>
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
