import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 480, H = 400;

interface TrackPoint { x: number; y: number; }
interface TireMark { x: number; y: number; alpha: number; }

function buildTrack(): TrackPoint[] {
  const pts: TrackPoint[] = [];
  const cx = W / 2, cy = H / 2;
  for (let a = 0; a < Math.PI * 2; a += 0.04) {
    const r = 130 + Math.sin(a * 3) * 40 + Math.cos(a * 5) * 20;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

export default function DriftKingsGame({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const keysRef = useRef(new Set<string>());
  const stateRef = useRef<any>(null);

  const reset = () => { stateRef.current = null; setScore(0); setGameOver(false); setStarted(false); };

  useEffect(() => {
    if (!started || gameOver) return;
    const track = buildTrack();
    if (!stateRef.current) {
      stateRef.current = {
        px: track[0].x, py: track[0].y, angle: 0, speed: 0, drift: 0,
        score: 0, laps: 0, checkpoint: 0, driftScore: 0, drifting: false,
        tireMarks: [] as TireMark[], gameOver: false, boost: 0,
        oilSlicks: Array.from({ length: 5 }, () => ({ x: track[Math.floor(Math.random() * track.length)].x + (Math.random() - 0.5) * 30, y: track[Math.floor(Math.random() * track.length)].y + (Math.random() - 0.5) * 30 })),
        boostPads: Array.from({ length: 3 }, () => { const p = track[Math.floor(Math.random() * track.length)]; return { x: p.x, y: p.y }; }),
      };
    }
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const s = stateRef.current;
    const kd = (e: KeyboardEvent) => { keysRef.current.add(e.key); e.preventDefault(); };
    const ku = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);

    let raf: number, tick = 0;
    const ROAD_HALF = 30;

    const isOnTrack = (x: number, y: number): boolean => {
      for (const p of track) {
        if (Math.hypot(x - p.x, y - p.y) < ROAD_HALF + 5) return true;
      }
      return false;
    };

    const loop = () => {
      tick++;
      const keys = keysRef.current;

      if (!s.gameOver) {
        const accel = keys.has("ArrowUp") || keys.has("w");
        const brake = keys.has("ArrowDown") || keys.has("s");
        const left = keys.has("ArrowLeft") || keys.has("a");
        const right = keys.has("ArrowRight") || keys.has("d");
        const driftKey = keys.has("Shift") || keys.has("z");

        if (accel) s.speed = Math.min(5 + (s.boost > 0 ? 2 : 0), s.speed + 0.15);
        else s.speed = Math.max(0, s.speed - 0.05);
        if (brake) s.speed = Math.max(-1, s.speed - 0.2);

        const turnRate = 0.04 * (s.speed / 3);
        if (left) s.angle -= turnRate;
        if (right) s.angle += turnRate;

        // drift mechanics
        if (driftKey && s.speed > 2 && (left || right)) {
          s.drifting = true;
          s.drift += (left ? -1 : 1) * 0.03;
          s.driftScore += Math.abs(s.drift) * s.speed;
        } else {
          if (s.drifting && s.driftScore > 50) {
            s.score += Math.floor(s.driftScore); playScore();
          }
          s.drifting = false; s.driftScore = 0; s.drift *= 0.9;
        }

        s.px += Math.cos(s.angle + s.drift) * s.speed;
        s.py += Math.sin(s.angle + s.drift) * s.speed;

        // tire marks
        if (s.drifting && s.speed > 1) {
          s.tireMarks.push({ x: s.px, y: s.py, alpha: 0.6 });
          if (s.tireMarks.length > 500) s.tireMarks.shift();
        }

        // off track penalty
        if (!isOnTrack(s.px, s.py)) { s.speed *= 0.95; }

        // oil slicks
        s.oilSlicks.forEach((o: any) => {
          if (Math.hypot(s.px - o.x, s.py - o.y) < 15) { s.drift += (Math.random() - 0.5) * 0.3; s.speed *= 0.9; }
        });

        // boost pads
        if (s.boost > 0) s.boost--;
        s.boostPads.forEach((b: any) => {
          if (Math.hypot(s.px - b.x, s.py - b.y) < 18) { s.boost = 60; }
        });

        // checkpoint / lap
        const cpIdx = Math.floor(track.length / 4);
        const checkpoints = [0, cpIdx, cpIdx * 2, cpIdx * 3];
        const cp = checkpoints[s.checkpoint % 4];
        if (Math.hypot(s.px - track[cp].x, s.py - track[cp].y) < 30) {
          s.checkpoint++;
          if (s.checkpoint % 4 === 0) { s.laps++; s.score += 200; playScore(); }
        }

        s.score += Math.floor(s.speed * 0.2);
        if (tick % 8 === 0) setScore(s.score);

        // end after 3 laps
        if (s.laps >= 3 && !s.gameOver) {
          s.gameOver = true; setScore(s.score); setGameOver(true); playScore(); onGameOver(s.score);
        }
      }

      // fade tire marks
      s.tireMarks.forEach((t: TireMark) => t.alpha *= 0.998);
      s.tireMarks = s.tireMarks.filter((t: TireMark) => t.alpha > 0.05);

      // ─── RENDER ───
      ctx.fillStyle = "#1a3a1a"; ctx.fillRect(0, 0, W, H);

      // track
      ctx.strokeStyle = "#555"; ctx.lineWidth = ROAD_HALF * 2; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); track.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
      // road surface
      ctx.strokeStyle = "#3a3a3a"; ctx.lineWidth = ROAD_HALF * 2 - 6;
      ctx.beginPath(); track.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
      // center dashes
      ctx.setLineDash([8, 12]); ctx.strokeStyle = "#666"; ctx.lineWidth = 1;
      ctx.beginPath(); track.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
      ctx.setLineDash([]);

      // tire marks
      s.tireMarks.forEach((t: TireMark) => {
        ctx.globalAlpha = t.alpha; ctx.fillStyle = "#222"; ctx.fillRect(t.x - 1, t.y - 1, 3, 3);
      });
      ctx.globalAlpha = 1;

      // oil slicks
      s.oilSlicks.forEach((o: any) => {
        ctx.fillStyle = "rgba(30,30,30,0.6)";
        ctx.beginPath(); ctx.ellipse(o.x, o.y, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(100,50,200,0.2)";
        ctx.beginPath(); ctx.ellipse(o.x, o.y, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
      });

      // boost pads
      s.boostPads.forEach((b: any) => {
        ctx.fillStyle = `rgba(0,200,255,${0.4 + Math.sin(tick * 0.1) * 0.2})`;
        ctx.fillRect(b.x - 8, b.y - 8, 16, 16);
        ctx.fillStyle = "#fff"; ctx.font = "10px monospace"; ctx.fillText("»", b.x - 4, b.y + 4);
      });

      // player car
      ctx.save(); ctx.translate(s.px, s.py); ctx.rotate(s.angle + s.drift);
      ctx.fillStyle = s.boost > 0 ? "#00e5ff" : "#e53935";
      ctx.fillRect(-12, -7, 24, 14);
      ctx.fillStyle = "#b71c1c"; ctx.fillRect(-10, -5, 8, 10);
      ctx.fillStyle = "#ffeb3b"; ctx.fillRect(10, -3, 3, 2); ctx.fillRect(10, 1, 3, 2);
      // exhaust
      if (s.speed > 2) {
        ctx.fillStyle = `rgba(255,${s.boost > 0 ? 100 : 200},0,0.6)`;
        ctx.fillRect(-16, -2, 4 + Math.random() * 4, 4);
      }
      ctx.restore();

      // HUD
      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, 0, W, 26);
      ctx.font = "bold 12px monospace";
      ctx.fillStyle = "#fff"; ctx.fillText(`Lap ${s.laps + 1}/3`, 8, 17);
      if (s.drifting) { ctx.fillStyle = "#ff9100"; ctx.fillText(`DRIFT +${Math.floor(s.driftScore)}`, 100, 17); }
      ctx.fillStyle = "#aaa"; ctx.fillText(`${s.score}pts`, W - 80, 17);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[6/5] bg-black" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Arrow keys to drive, SHIFT + turn to drift! Complete 3 laps 🏁</p>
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
