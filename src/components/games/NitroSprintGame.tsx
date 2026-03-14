import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 480, H = 360;
const ROAD_W = 220;
const SEG_LEN = 200;
const DRAW_DIST = 80;

interface Segment { z: number; curve: number; y: number; cars: { offset: number; color: string }[]; trees: { side: number; offset: number }[]; }

function buildTrack(): Segment[] {
  const segs: Segment[] = [];
  for (let i = 0; i < 3000; i++) {
    let curve = 0, y = 0;
    if (i > 20 && i < 60) curve = 2;
    if (i > 80 && i < 120) curve = -3;
    if (i > 150 && i < 200) curve = 1.5;
    if (i > 250 && i < 300) curve = -2;
    if (i > 100 && i < 130) y = Math.sin((i - 100) / 30 * Math.PI) * 1200;
    if (i > 200 && i < 250) y = Math.sin((i - 200) / 50 * Math.PI) * 800;

    const cars: { offset: number; color: string }[] = [];
    if (i > 30 && Math.random() < 0.04) {
      cars.push({ offset: (Math.random() - 0.5) * 1.4, color: ["#e53935", "#1e88e5", "#fdd835", "#43a047"][Math.floor(Math.random() * 4)] });
    }
    const trees: { side: number; offset: number }[] = [];
    if (Math.random() < 0.3) trees.push({ side: Math.random() > 0.5 ? 1 : -1, offset: 1.2 + Math.random() * 0.5 });

    segs.push({ z: i * SEG_LEN, curve, y, cars, trees });
  }
  return segs;
}

function project(z: number, camZ: number, camY: number, camFov: number) {
  const d = z - camZ;
  if (d <= 0) return null;
  const scale = camFov / d;
  return { scale, screenY: H / 2 - (0 - camY) * scale };
}

export default function NitroSprintGame({ onGameOver }: GameComponentProps) {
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
      stateRef.current = { pos: 0, speed: 0, playerX: 0, nitro: 100, score: 0, segs: buildTrack(), gameOver: false, shake: 0, lap: 0 };
    }
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const s = stateRef.current;
    const kd = (e: KeyboardEvent) => { keysRef.current.add(e.key); e.preventDefault(); };
    const ku = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);

    let raf: number, tick = 0;

    const loop = () => {
      tick++;
      const keys = keysRef.current;
      const maxSpeed = 250;

      if (!s.gameOver) {
        if (keys.has("ArrowUp") || keys.has("w")) s.speed = Math.min(maxSpeed, s.speed + 3);
        else s.speed = Math.max(0, s.speed - 1.5);
        if (keys.has("ArrowDown") || keys.has("s")) s.speed = Math.max(0, s.speed - 4);
        if (keys.has("ArrowLeft") || keys.has("a")) s.playerX -= 0.04 * (s.speed / maxSpeed);
        if (keys.has("ArrowRight") || keys.has("d")) s.playerX += 0.04 * (s.speed / maxSpeed);
        if ((keys.has("Shift") || keys.has("n")) && s.nitro > 0) { s.speed = Math.min(maxSpeed * 1.3, s.speed + 5); s.nitro = Math.max(0, s.nitro - 0.5); }
        else { s.nitro = Math.min(100, s.nitro + 0.1); }

        // road curve pull
        const segIdx = Math.floor(s.pos / SEG_LEN) % s.segs.length;
        const seg = s.segs[segIdx];
        s.playerX -= seg.curve * 0.003 * (s.speed / maxSpeed);
        s.playerX = Math.max(-2.5, Math.min(2.5, s.playerX));

        // off road penalty
        if (Math.abs(s.playerX) > 1.1) s.speed *= 0.97;

        // car collision
        seg.cars.forEach((car: any) => {
          if (Math.abs(s.playerX - car.offset) < 0.3) {
            s.speed *= 0.3; s.shake = 10; playHit();
          }
        });

        s.pos += s.speed;
        s.score += Math.floor(s.speed * 0.01);

        // wrap track
        if (s.pos > s.segs.length * SEG_LEN) { s.pos = 0; s.lap++; s.score += 500; playScore(); }

        if (s.shake > 0) s.shake--;
        if (tick % 5 === 0) setScore(s.score);
      }

      // ─── RENDER ───
      const sx = s.shake > 0 ? (Math.random() - 0.5) * 4 : 0;
      const sy = s.shake > 0 ? (Math.random() - 0.5) * 4 : 0;

      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, H / 2);
      sky.addColorStop(0, "#0a1628"); sky.addColorStop(1, "#1a237e");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

      // stars
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 30; i++) {
        const stx = ((i * 137 + tick * 0.02) % W);
        ctx.fillRect(stx, (i * 47) % (H / 2), 1, 1);
      }

      ctx.save(); ctx.translate(sx, sy);

      const camH = 1000;
      const baseIdx = Math.floor(s.pos / SEG_LEN);
      let cx = 0, cy = 0;

      for (let n = 0; n < DRAW_DIST; n++) {
        const idx = (baseIdx + n) % s.segs.length;
        const seg = s.segs[idx];
        const z = (baseIdx + n) * SEG_LEN;
        const p = project(z, s.pos, camH + seg.y * 0.01, 120);
        if (!p || p.scale <= 0) continue;

        const roadW = ROAD_W * p.scale;
        const segW = roadW * 1.3;
        const screenX = W / 2 + cx * p.scale - s.playerX * roadW * 0.5;

        // grass
        ctx.fillStyle = n % 2 === 0 ? "#1b5e20" : "#2e7d32";
        ctx.fillRect(0, p.screenY, W, 4 / p.scale * 0.01 + 2);

        // road
        ctx.fillStyle = n % 2 === 0 ? "#37474f" : "#424242";
        ctx.fillRect(screenX - roadW / 2, p.screenY, roadW, 4 / p.scale * 0.01 + 2);

        // center line
        if (n % 4 < 2) {
          ctx.fillStyle = "#fff";
          ctx.fillRect(screenX - 1, p.screenY, 2, 2);
        }

        // rumble strips
        ctx.fillStyle = n % 2 === 0 ? "#e53935" : "#fff";
        ctx.fillRect(screenX - roadW / 2 - 4, p.screenY, 4, 2);
        ctx.fillRect(screenX + roadW / 2, p.screenY, 4, 2);

        // trees
        seg.trees.forEach((t: any) => {
          const tx = screenX + t.side * roadW * t.offset;
          const ts = Math.max(2, 40 * p.scale);
          ctx.fillStyle = "#1b5e20";
          ctx.beginPath(); ctx.moveTo(tx, p.screenY); ctx.lineTo(tx - ts / 2, p.screenY - ts * 1.5); ctx.lineTo(tx + ts / 2, p.screenY - ts * 1.5); ctx.fill();
          ctx.fillStyle = "#4e342e"; ctx.fillRect(tx - ts * 0.1, p.screenY, ts * 0.2, 2);
        });

        // other cars
        seg.cars.forEach((car: any) => {
          const cx2 = screenX + car.offset * roadW * 0.4;
          const cs = Math.max(4, 30 * p.scale);
          ctx.fillStyle = car.color;
          ctx.fillRect(cx2 - cs / 2, p.screenY - cs * 0.6, cs, cs * 0.5);
          ctx.fillStyle = "#111";
          ctx.fillRect(cx2 - cs / 2 + 2, p.screenY - cs * 0.5, cs - 4, cs * 0.2);
        });

        cx += seg.curve * (s.speed / 200);
        cy += seg.y;
      }

      // player car
      const carW = 36, carH = 20;
      const carX = W / 2 - carW / 2, carY = H - 60;
      ctx.fillStyle = "#1e88e5"; ctx.fillRect(carX, carY, carW, carH);
      ctx.fillStyle = "#0d47a1"; ctx.fillRect(carX + 4, carY - 8, carW - 8, 10);
      ctx.fillStyle = "#90caf9"; ctx.fillRect(carX + 6, carY - 6, carW - 12, 6);
      // wheels
      ctx.fillStyle = "#222"; ctx.fillRect(carX - 3, carY + 2, 6, 8); ctx.fillRect(carX + carW - 3, carY + 2, 6, 8);
      ctx.fillRect(carX - 3, carY + carH - 6, 6, 8); ctx.fillRect(carX + carW - 3, carY + carH - 6, 6, 8);
      // nitro flame
      if (s.speed > maxSpeed && tick % 2 === 0) {
        ctx.fillStyle = "#ff9100"; ctx.fillRect(carX + 8, carY + carH, 6, 8 + Math.random() * 6);
        ctx.fillRect(carX + carW - 14, carY + carH, 6, 8 + Math.random() * 6);
      }

      ctx.restore();

      // HUD
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, W, 28);
      ctx.font = "bold 12px monospace"; ctx.fillStyle = "#fff";
      ctx.fillText(`${Math.floor(s.speed)} km/h`, 8, 18);
      ctx.fillStyle = "#4caf50"; ctx.fillText(`Lap ${s.lap + 1}`, 120, 18);
      // nitro bar
      ctx.fillStyle = "#333"; ctx.fillRect(W - 110, 8, 60, 10);
      ctx.fillStyle = s.nitro > 30 ? "#2196f3" : "#f44336";
      ctx.fillRect(W - 110, 8, (s.nitro / 100) * 60, 10);
      ctx.fillStyle = "#fff"; ctx.font = "9px monospace"; ctx.fillText("N₂O", W - 108, 16);
      ctx.fillStyle = "#aaa"; ctx.font = "bold 12px monospace"; ctx.fillText(`${s.score}`, W - 45, 18);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[4/3] bg-black" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">↑↓ accelerate/brake, ←→ steer, SHIFT for nitro! 🏎️</p>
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
