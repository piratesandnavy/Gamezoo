import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playLevelUp, playScore } from "@/lib/game-sounds";

const W = 350, H = 450;

interface Star { angle: number }
interface Apple { angle: number; collected: boolean }

export default function StarStick({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    discAngle: 0, discSpeed: 0.02, stars: [] as Star[], apples: [] as Apple[],
    throwing: false, throwY: H - 50, throwVY: 0,
    score: 0, over: false, ammo: 10, level: 1
  });

  const reset = () => {
    s.current = { discAngle: 0, discSpeed: 0.02, stars: [], apples: [], throwing: false, throwY: H - 50, throwVY: 0, score: 0, over: false, ammo: 10, level: 1 };
    // place initial apples
    const appleCount = 2;
    for (let i = 0; i < appleCount; i++) {
      s.current.apples.push({ angle: Math.random() * Math.PI * 2, collected: false });
    }
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const CX = W / 2, CY = 160, DISC_R = 60;

    // initial apples
    if (st.apples.length === 0) {
      for (let i = 0; i < 2; i++) st.apples.push({ angle: Math.random() * Math.PI * 2, collected: false });
    }

    const onClick = () => {
      if (st.throwing || st.over || st.ammo <= 0) return;
      st.throwing = true; st.throwY = H - 50; st.throwVY = -9;
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.discAngle += st.discSpeed;

      if (st.throwing) {
        st.throwY += st.throwVY;
        if (st.throwY <= CY + DISC_R + 10) {
          const newAngle = ((Math.PI / 2 - st.discAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          // check collision with stars
          let hitStar = false;
          for (const s2 of st.stars) {
            let diff = Math.abs(newAngle - s2.angle);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff < 0.22) { hitStar = true; break; }
          }
          if (hitStar) {
            st.over = true; playGameOver(); setGameOver(true);
            if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          } else {
            st.stars.push({ angle: newAngle });
            st.ammo--;
            st.score += 10;
            // check apple hits
            st.apples.forEach(a => {
              if (a.collected) return;
              let diff = Math.abs(newAngle - a.angle);
              if (diff > Math.PI) diff = Math.PI * 2 - diff;
              if (diff < 0.3) { a.collected = true; st.score += 50; }
            });
            setScore(st.score);
            if (st.ammo <= 0) {
              playLevelUp(); st.level++; st.ammo = 10 + st.level;
              st.stars = []; st.apples = [];
              for (let i = 0; i < 1 + st.level; i++) st.apples.push({ angle: Math.random() * Math.PI * 2, collected: false });
              st.discSpeed = 0.02 + st.level * 0.008;
              if (st.level > 2 && Math.random() > 0.5) st.discSpeed *= -1;
              st.score += 30; playScore(); setScore(st.score);
            }
          }
          st.throwing = false;
        }
      }

      // draw
      ctx.fillStyle = "#1e1e2e"; ctx.fillRect(0, 0, W, H);

      // disc
      ctx.save(); ctx.translate(CX, CY); ctx.rotate(st.discAngle);
      ctx.fillStyle = "#37474f"; ctx.beginPath(); ctx.arc(0, 0, DISC_R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#546e7a"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#263238"; ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
      // pattern lines
      for (let i = 0; i < 4; i++) {
        ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(i * Math.PI / 2) * DISC_R, Math.sin(i * Math.PI / 2) * DISC_R); ctx.stroke();
      }
      ctx.restore();

      // apples on disc
      st.apples.forEach(a => {
        if (a.collected) return;
        const ax = CX + Math.cos(a.angle + st.discAngle - Math.PI / 2) * (DISC_R + 12);
        const ay = CY + Math.sin(a.angle + st.discAngle - Math.PI / 2) * (DISC_R + 12);
        ctx.font = "16px sans-serif"; ctx.fillText("🍎", ax - 8, ay + 6);
      });

      // stuck stars
      st.stars.forEach(s2 => {
        const sx = CX + Math.cos(s2.angle + st.discAngle - Math.PI / 2) * (DISC_R + 8);
        const sy = CY + Math.sin(s2.angle + st.discAngle - Math.PI / 2) * (DISC_R + 8);
        ctx.font = "14px sans-serif"; ctx.fillText("⭐", sx - 7, sy + 5);
      });

      // throwing star
      if (!st.throwing && !st.over) {
        ctx.font = "22px sans-serif"; ctx.fillText("⭐", CX - 11, H - 35);
      }
      if (st.throwing) {
        ctx.font = "22px sans-serif"; ctx.fillText("⭐", CX - 11, st.throwY);
      }

      ctx.fillStyle = "#fff"; ctx.font = "bold 18px monospace"; ctx.fillText(`${st.score}`, W / 2 - 15, 28);
      ctx.fillStyle = "#999"; ctx.font = "12px monospace";
      ctx.fillText(`⭐ ${st.ammo}`, 15, 28); ctx.fillText(`Lv ${st.level}`, W - 55, 28);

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
          <p className="text-muted-foreground text-sm">Click to throw stars at the disc! Collect apples, avoid collisions! ⭐</p>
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
