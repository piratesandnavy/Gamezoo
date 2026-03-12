import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 450, H = 300;

function genWaves(offset: number): number[] {
  const pts: number[] = [];
  for (let x = 0; x <= W + 100; x += 2) {
    const nx = (x + offset) * 0.01;
    const y = H * 0.55 + Math.sin(nx * 2.5) * 40 + Math.sin(nx * 5.5) * 20 + Math.cos(nx * 1.2) * 30;
    pts.push(Math.min(H - 10, Math.max(80, y)));
  }
  return pts;
}

export default function WaveRider({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    px: 80, py: 100, vy: 0, speed: 2.5, offset: 0, score: 0, over: false,
    touching: false, airTime: 0, bestAir: 0, combo: 0
  });

  const reset = () => {
    s.current = { px: 80, py: 100, vy: 0, speed: 2.5, offset: 0, score: 0, over: false, touching: false, airTime: 0, bestAir: 0, combo: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onDown = () => { st.touching = true; };
    const onUp = () => { st.touching = false; };
    c.addEventListener("mousedown", onDown); c.addEventListener("mouseup", onUp);
    const kd = (e: KeyboardEvent) => { if (e.key === " ") { e.preventDefault(); st.touching = true; } };
    const ku = (e: KeyboardEvent) => { if (e.key === " ") st.touching = false; };
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);

    let raf: number;
    const loop = () => {
      const waves = genWaves(st.offset);
      const waveY = waves[Math.floor(st.px / 2)] || H - 20;

      if (st.touching) st.vy += 0.4; else st.vy += 0.12;
      st.py += st.vy;

      let onWave = false;
      if (st.py >= waveY - 6) {
        st.py = waveY - 6; onWave = true;
        const nextY = waves[Math.floor(st.px / 2) + 3] || waveY;
        const slope = (nextY - waveY) / 6;

        // air bonus landing
        if (st.airTime > 20) {
          st.combo++; st.score += st.airTime * st.combo; playScore(); setScore(st.score);
          st.bestAir = Math.max(st.bestAir, st.airTime);
        }
        st.airTime = 0;

        if (slope > 0.08) {
          st.speed = Math.min(9, st.speed + 0.1);
          if (st.touching) { st.vy = -4 - slope * 4; st.speed = Math.min(9, st.speed + 0.2); st.py = waveY - 8; }
        } else if (slope < -0.15) {
          st.speed = Math.max(1, st.speed - 0.05);
          if (st.speed < 1.2 && !st.over) {
            st.over = true; playGameOver(); setGameOver(true);
            if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          }
        }
        st.vy *= 0.3;
      } else {
        st.airTime++;
        st.speed = Math.max(1.5, st.speed - 0.002);
        if (st.airTime === 1) st.combo = 0;
      }

      st.offset += st.speed;
      st.score += Math.floor(st.speed * 0.5);
      playScore(); setScore(st.score);

      // draw ocean
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#0288d1"); grad.addColorStop(0.5, "#01579b"); grad.addColorStop(1, "#002f6c");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      // clouds
      ctx.fillStyle = "rgba(255,255,255,0.2)"; ctx.font = "20px sans-serif";
      for (let i = 0; i < 4; i++) ctx.fillText("☁️", ((i * 137 - st.offset * 0.1) % (W + 40)) - 20, 20 + i * 15);

      // waves
      ctx.fillStyle = "#1565c0";
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 2) ctx.lineTo(x, waves[Math.floor(x / 2)] || H);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      // foam
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 2) ctx.lineTo(x, (waves[Math.floor(x / 2)] || H) - 3);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      // player (surfer)
      ctx.save(); ctx.translate(st.px, st.py);
      ctx.rotate(Math.atan2(st.vy, st.speed) * 0.4);
      ctx.font = "22px sans-serif"; ctx.fillText("🏄", -11, 8);
      ctx.restore();

      // air trick indicator
      if (st.airTime > 10) {
        ctx.fillStyle = "#ffd600"; ctx.font = "bold 16px monospace";
        ctx.fillText(`AIR! +${st.airTime}`, st.px - 20, st.py - 25);
      }
      if (st.combo > 1) {
        ctx.fillStyle = "#ff9100"; ctx.font = "bold 12px monospace";
        ctx.fillText(`x${st.combo} COMBO`, st.px - 25, st.py - 40);
      }

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 13px monospace";
      ctx.fillText(`${st.score}pts`, 10, 22);
      ctx.fillStyle = "#333"; ctx.fillRect(W - 80, 10, 60, 8);
      ctx.fillStyle = st.speed > 5 ? "#4caf50" : st.speed > 2.5 ? "#ffc107" : "#f44336";
      ctx.fillRect(W - 80, 10, (st.speed / 9) * 60, 8);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mouseup", onUp); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[3/2]" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Hold mouse/SPACE to dive into waves! Ride crests for air tricks 🏄</p>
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
