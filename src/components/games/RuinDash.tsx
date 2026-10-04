import { emitLiveScore } from '@/lib/live-score';
import { getDragonBuffs } from '@/lib/dragon-buffs';
import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useActivePet, buildPetFrames, drawPet, isDragonFormActive } from "@/lib/pet-sprite";
import { drawMiniDragon } from "@/lib/dragon-sprite";
import { playCoin, playGameOver, playHit, playJump, playScore } from "@/lib/game-sounds";

const W = 350, H = 400;
const LANES = [-50, 0, 50];

interface Obstacle { lane: number; z: number; type: "rock" | "fire" | "gap"; w: number }
interface Coin { lane: number; z: number; collected: boolean }

export default function RuinDash({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activePet = useActivePet();
  const petFramesRef = useRef<HTMLCanvasElement[] | null>(null);
  const dragonRef = useRef(false);
  dragonRef.current = isDragonFormActive(activePet);
  useEffect(() => { petFramesRef.current = buildPetFrames(activePet?.species); }, [activePet?.species]);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    lane: 1, targetLane: 1, playerY: 0, jumping: false, vy: 0,
    obstacles: [] as Obstacle[], coins: [] as Coin[],
    score: 0, over: false, timer: 0, speed: 4, distance: 0
  });

  const reset = () => {
    s.current = { lane: 1, targetLane: 1, playerY: 0, jumping: false, vy: 0, obstacles: [], coins: [], score: 0, over: false, timer: 0, speed: 4, distance: 0, shield: undefined } as any;
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onClick = (e: MouseEvent) => {
      if (st.over) return;
      const r = c.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width;
      const my = (e.clientY - r.top) / r.height;
      if (my < 0.4) { st.jumping = true; playJump(); st.vy = -6 * getDragonBuffs().jumpMult; }
      else if (mx < 0.33) { st.targetLane = Math.max(0, st.targetLane - 1); }
      else if (mx > 0.66) { st.targetLane = Math.min(2, st.targetLane + 1); }
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.timer++; st.distance += st.speed * 0.1;

      // lane transition
      const laneX = LANES[st.targetLane];
      const curX = LANES[st.lane];
      if (st.lane !== st.targetLane) st.lane = st.targetLane;

      // jump physics
      if (st.jumping) {
        st.vy += 0.35 * getDragonBuffs().gravityMult; st.playerY += st.vy;
        if (st.playerY >= 0) { st.playerY = 0; st.jumping = false; st.vy = 0; }
      }

      // spawn
      if (st.timer % Math.max(20, 40 - Math.floor(st.distance / 30)) === 0) {
        const lane = Math.floor(Math.random() * 3);
        st.obstacles.push({ lane, z: 600, type: Math.random() < 0.3 ? "fire" : "rock", w: 30 });
      }
      if (st.timer % 25 === 0) {
        st.coins.push({ lane: Math.floor(Math.random() * 3), z: 600, collected: false });
      }

      st.obstacles.forEach(o => { o.z -= st.speed; });
      st.coins.forEach(co => { co.z -= st.speed; });
      st.obstacles = st.obstacles.filter(o => o.z > -50);
      st.coins = st.coins.filter(co => co.z > -50);

      // collision
      st.obstacles.forEach(o => {
        if (o.z > 20 && o.z < 60 && o.lane === st.lane) {
          if (o.type === "rock" && st.playerY >= -10) {
            if ((st as any).shield === undefined) (st as any).shield = getDragonBuffs().hornShield; if ((st as any).shield) { (st as any).shield = false; o.z = -100; playHit(); navigator.vibrate?.([20, 30, 20]); return; } if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
          }
          if (o.type === "fire") {
            if ((st as any).shield === undefined) (st as any).shield = getDragonBuffs().hornShield; if ((st as any).shield) { (st as any).shield = false; o.z = -100; playHit(); navigator.vibrate?.([20, 30, 20]); return; } if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
          }
        }
      });
      st.coins.forEach(co => {
        if (!co.collected && co.z > 20 && co.z < 60 && co.lane === st.lane && st.playerY < 5) {
          co.collected = true; st.score += Math.round(25 * getDragonBuffs().pickupMult); playScore(); setScore(st.score); emitLiveScore(st.score);
        }
      });

      st.speed = 4 + st.distance * 0.005;
      if (st.timer % 15 === 0) { st.score++; setScore(st.score); emitLiveScore(st.score); }

      // draw - perspective
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#1a0a00"); grad.addColorStop(0.5, "#2d1500"); grad.addColorStop(1, "#5d3a1a");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      // path perspective
      const pathTop = 120, pathBot = H - 20;
      const pathWidthTop = 80, pathWidthBot = 280;
      ctx.fillStyle = "#3e2723";
      ctx.beginPath();
      ctx.moveTo(W / 2 - pathWidthTop / 2, pathTop);
      ctx.lineTo(W / 2 + pathWidthTop / 2, pathTop);
      ctx.lineTo(W / 2 + pathWidthBot / 2, pathBot);
      ctx.lineTo(W / 2 - pathWidthBot / 2, pathBot);
      ctx.closePath(); ctx.fill();

      // lane lines
      ctx.strokeStyle = "rgba(255,255,255,0.1)"; ctx.lineWidth = 1;
      for (let i = 0; i < 2; i++) {
        const topX = W / 2 + (i - 0.5) * (pathWidthTop / 3);
        const botX = W / 2 + (i - 0.5) * (pathWidthBot / 3);
        ctx.beginPath(); ctx.moveTo(topX, pathTop); ctx.lineTo(botX, pathBot); ctx.stroke();
      }

      // obstacles & coins in perspective
      const project = (lane: number, z: number) => {
        const pct = Math.max(0, Math.min(1, z / 500));
        const y = pathTop + (1 - pct) * (pathBot - pathTop);
        const w = pathWidthTop + (1 - pct) * (pathWidthBot - pathWidthTop);
        const x = W / 2 + LANES[lane] * (w / pathWidthBot) * 0.8;
        const scale = 0.3 + (1 - pct) * 0.7;
        return { x, y, scale };
      };

      // draw obstacles
      [...st.obstacles].sort((a, b) => b.z - a.z).forEach(o => {
        if (o.z < 0 || o.z > 550) return;
        const { x, y, scale } = project(o.lane, o.z);
        ctx.font = `${Math.floor(24 * scale)}px sans-serif`;
        ctx.fillText(o.type === "fire" ? "🔥" : "🪨", x - 10 * scale, y);
      });
      st.coins.forEach(co => {
        if (co.collected || co.z < 0) return;
        const { x, y, scale } = project(co.lane, co.z);
        ctx.font = `${Math.floor(18 * scale)}px sans-serif`;
        ctx.fillText("🪙", x - 8 * scale, y - 10 * scale);
      });

      // player
      const playerProj = project(st.lane, 40);
      const py = playerProj.y + st.playerY * 2;
      if (dragonRef.current) {
        drawMiniDragon(ctx, playerProj.x, py - 16, 44, st.timer);
      } else if (petFramesRef.current) {
        drawPet(ctx, petFramesRef.current, st.timer, playerProj.x, py - 16, 40, { speed: st.jumping ? 20 : 6 });
      } else {
        ctx.font = "28px sans-serif"; ctx.fillText("🏃", playerProj.x - 14, py);
      }

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 24);
      ctx.fillText(`${Math.floor(st.distance)}m`, W - 70, 24);

      // controls hint
      ctx.fillStyle = "#666"; ctx.font = "10px monospace";
      ctx.fillText("← left | ↑ jump | right →", W / 2 - 70, H - 5);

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
          <p className="text-muted-foreground text-sm">Click left/right to switch lanes, top to jump! Collect coins! 🏃</p>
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
