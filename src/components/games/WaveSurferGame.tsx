import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 500, H = 340;

interface Buoy { x: number; y: number; passed: boolean; }
interface Ramp { x: number; y: number; w: number; }
interface Splash { x: number; y: number; vx: number; vy: number; life: number; }

export default function WaveSurferGame({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const keysRef = useRef(new Set<string>());
  const stateRef = useRef<any>(null);

  const reset = () => { stateRef.current = null; setScore(0); setGameOver(false); setStarted(false); };

  useEffect(() => {
    if (!started || gameOver) return;
    if (!stateRef.current) {
      const buoys: Buoy[] = [];
      const ramps: Ramp[] = [];
      for (let i = 0; i < 40; i++) {
        buoys.push({ x: 300 + i * 250 + Math.random() * 150, y: 100 + Math.random() * 120, passed: false });
        if (Math.random() > 0.5) ramps.push({ x: 400 + i * 300 + Math.random() * 200, y: 0, w: 40 });
      }
      stateRef.current = {
        px: 60, py: H * 0.55, vx: 4, vy: 0, angle: 0,
        camX: 0, score: 0, airborne: false, airTime: 0, trickScore: 0, tricks: 0,
        buoys, ramps, splashes: [] as Splash[], gameOver: false, hp: 3,
      };
    }
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const s = stateRef.current;
    const kd = (e: KeyboardEvent) => { keysRef.current.add(e.key); e.preventDefault(); };
    const ku = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);

    let raf: number, tick = 0;

    const getWaveY = (x: number) => {
      const t = tick * 0.02;
      return H * 0.55 + Math.sin((x + t * 80) * 0.015) * 25 + Math.sin((x + t * 40) * 0.03) * 15 + Math.cos((x + t * 60) * 0.008) * 20;
    };

    const addSplash = (x: number, y: number, n: number) => {
      for (let i = 0; i < n; i++) s.splashes.push({ x, y, vx: (Math.random() - 0.5) * 5, vy: -2 - Math.random() * 4, life: 20 + Math.random() * 10 });
    };

    const loop = () => {
      tick++;
      const keys = keysRef.current;

      if (!s.gameOver) {
        if (keys.has("ArrowUp") || keys.has("w")) s.vy -= 0.4;
        if (keys.has("ArrowDown") || keys.has("s")) s.vy += 0.3;
        if (keys.has("ArrowLeft") || keys.has("a")) s.vx = Math.max(2, s.vx - 0.1);
        if (keys.has("ArrowRight") || keys.has("d")) s.vx = Math.min(8, s.vx + 0.1);

        // trick while airborne
        if (s.airborne && (keys.has("z") || keys.has("x"))) {
          s.angle += 0.15;
          s.trickScore += 5;
        }

        s.vy += 0.15; // gravity
        s.px += s.vx; s.py += s.vy;

        const waveY = getWaveY(s.px);

        // ramp check
        s.ramps.forEach((r: Ramp) => {
          r.y = getWaveY(r.x) - 8;
          if (!s.airborne && Math.abs(s.px - r.x) < r.w / 2 && s.py >= r.y - 10) {
            s.vy = -7 - s.vx * 0.5; s.airborne = true; s.airTime = 0; s.trickScore = 0; s.angle = 0;
            addSplash(s.px, waveY, 8);
          }
        });

        if (s.py >= waveY - 4) {
          if (s.airborne) {
            // landing
            s.airborne = false;
            const bonus = Math.floor(s.airTime * 5 + s.trickScore);
            if (bonus > 20) { s.score += bonus; s.tricks++; playScore(); }
            addSplash(s.px, waveY, 12);
            s.angle = 0;
          }
          s.py = waveY - 4;
          s.vy *= 0.3;
          // wave slope pushes
          const nextY = getWaveY(s.px + 10);
          const slope = (nextY - waveY) / 10;
          s.vx += slope * 0.5;
          s.vx = Math.max(1.5, Math.min(8, s.vx));
          // spray
          if (tick % 3 === 0) addSplash(s.px - 10, waveY, 1);
        } else {
          s.airborne = true;
          s.airTime++;
        }

        // buoys
        s.buoys.forEach((b: Buoy) => {
          b.y = getWaveY(b.x) - 15;
          if (!b.passed && s.px > b.x) {
            b.passed = true;
            const dist = Math.abs(s.py - b.y);
            if (dist < 30) { s.score += 50; playScore(); }
            else if (dist < 60) { s.score += 20; }
          }
          // collision
          if (Math.abs(s.px - b.x) < 12 && Math.abs(s.py - b.y) < 15) {
            s.hp--; s.vx *= 0.5; playHit(); addSplash(b.x, b.y, 10);
            if (s.hp <= 0) { s.gameOver = true; setScore(s.score); setGameOver(true); playGameOver(); onGameOver(s.score); }
          }
        });

        s.camX += (s.px - W / 3 - s.camX) * 0.1;
        s.score += Math.floor(s.vx * 0.3);
        if (tick % 5 === 0) setScore(s.score);
      }

      // particles
      s.splashes = s.splashes.filter((sp: Splash) => { sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.2; sp.life--; return sp.life > 0; });

      // ─── RENDER ───
      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.5);
      sky.addColorStop(0, "#e3f2fd"); sky.addColorStop(1, "#42a5f5");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

      // sun
      ctx.fillStyle = "#fff3e0";
      ctx.beginPath(); ctx.arc(W - 60, 50, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffcc02";
      ctx.beginPath(); ctx.arc(W - 60, 50, 22, 0, Math.PI * 2); ctx.fill();

      ctx.save(); ctx.translate(-s.camX, 0);

      // water body
      ctx.fillStyle = "#0277bd";
      ctx.fillRect(s.camX, H * 0.55, W, H * 0.45);

      // animated waves
      for (let layer = 0; layer < 3; layer++) {
        const alpha = 0.3 - layer * 0.08;
        ctx.fillStyle = `rgba(2,136,209,${alpha})`;
        ctx.beginPath(); ctx.moveTo(s.camX, H);
        for (let x = s.camX; x <= s.camX + W; x += 4) {
          ctx.lineTo(x, getWaveY(x + layer * 30) + layer * 12);
        }
        ctx.lineTo(s.camX + W, H); ctx.closePath(); ctx.fill();
      }

      // wave surface line
      ctx.strokeStyle = "#4fc3f7"; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = s.camX; x <= s.camX + W; x += 3) {
        const wy = getWaveY(x);
        x === s.camX ? ctx.moveTo(x, wy) : ctx.lineTo(x, wy);
      }
      ctx.stroke();

      // foam
      ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = s.camX; x <= s.camX + W; x += 3) ctx.lineTo(x, getWaveY(x) + 3);
      ctx.stroke();

      // ramps
      s.ramps.forEach((r: Ramp) => {
        if (r.x < s.camX - 60 || r.x > s.camX + W + 60) return;
        ctx.fillStyle = "#8d6e63";
        ctx.beginPath(); ctx.moveTo(r.x - r.w / 2, r.y + 5); ctx.lineTo(r.x, r.y - 12); ctx.lineTo(r.x + r.w / 2, r.y + 5); ctx.fill();
        ctx.fillStyle = "#795548";
        ctx.fillRect(r.x - r.w / 2, r.y + 3, r.w, 3);
      });

      // buoys
      s.buoys.forEach((b: Buoy) => {
        if (b.x < s.camX - 40 || b.x > s.camX + W + 40) return;
        ctx.fillStyle = b.passed ? "#4caf50" : "#f44336";
        ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.fillRect(b.x - 1, b.y - 14, 2, 10);
        ctx.fillStyle = "#ff9800";
        ctx.beginPath(); ctx.moveTo(b.x + 1, b.y - 14); ctx.lineTo(b.x + 8, b.y - 10); ctx.lineTo(b.x + 1, b.y - 8); ctx.fill();
      });

      // splashes
      s.splashes.forEach((sp: Splash) => {
        ctx.globalAlpha = sp.life / 25;
        ctx.fillStyle = "#e1f5fe";
        ctx.beginPath(); ctx.arc(sp.x, sp.y, 2 + Math.random(), 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;

      // player (jet ski)
      ctx.save(); ctx.translate(s.px, s.py);
      ctx.rotate(s.airborne ? s.angle : Math.atan2(s.vy, s.vx) * 0.3);
      // hull
      ctx.fillStyle = "#e53935";
      ctx.beginPath(); ctx.moveTo(-16, 4); ctx.lineTo(16, 0); ctx.lineTo(18, 4); ctx.lineTo(-14, 8); ctx.closePath(); ctx.fill();
      // seat
      ctx.fillStyle = "#1565c0"; ctx.fillRect(-6, -4, 10, 6);
      // rider
      ctx.fillStyle = "#ffcc80"; ctx.fillRect(-2, -10, 6, 7);
      ctx.fillStyle = "#e53935"; ctx.fillRect(-3, -12, 8, 4);
      // wake
      if (!s.airborne && s.vx > 2) {
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.beginPath(); ctx.moveTo(-16, 6); ctx.lineTo(-26 - s.vx * 3, 10); ctx.lineTo(-16, 10); ctx.fill();
      }
      ctx.restore();

      ctx.restore();

      // airborne trick display
      if (s.airborne && s.airTime > 15) {
        ctx.fillStyle = "#ffd600"; ctx.font = "bold 16px monospace";
        ctx.fillText(`AIR! +${Math.floor(s.airTime * 5 + s.trickScore)}`, W / 2 - 50, 60);
      }

      // HUD
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, W, 26);
      ctx.font = "bold 12px monospace";
      ctx.fillStyle = "#ef5350"; ctx.fillText(`♥ ${s.hp}`, 8, 17);
      ctx.fillStyle = "#4fc3f7"; ctx.fillText(`${Math.floor(s.vx * 20)} km/h`, 60, 17);
      ctx.fillStyle = "#ffd600"; ctx.fillText(`Tricks: ${s.tricks}`, 180, 17);
      ctx.fillStyle = "#fff"; ctx.fillText(`${s.score}pts`, W - 80, 17);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[25/17] bg-black" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Arrow keys to steer, hit ramps for air tricks! Z/X to spin! 🚤</p>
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
