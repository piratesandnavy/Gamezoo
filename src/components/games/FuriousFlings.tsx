import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore, playShoot } from "@/lib/game-sounds";

interface Block { x: number; y: number; w: number; h: number; hp: number }
interface Proj { x: number; y: number; vx: number; vy: number }

const W = 400, H = 300, G = 0.3, SLING = { x: 60, y: 240 };

function makeBlocks(): Block[] {
  const b: Block[] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < (3 - i); j++)
    b.push({ x: 280 + j * 32, y: H - 30 - i * 32, w: 28, h: 28, hp: 1 });
  return b;
}

export default function FuriousFlings({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const stateRef = useRef({
    blocks: makeBlocks(), proj: null as Proj | null, shots: 3,
    dragging: false, dx: 0, dy: 0, score: 0, over: false
  });

  const reset = () => {
    stateRef.current = { blocks: makeBlocks(), proj: null, shots: 3, dragging: false, dx: 0, dy: 0, score: 0, over: false };
    savedRef.current = false;
    playScore(); setScore(0); setGameOver(false); setStarted(false);
    startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const s = stateRef.current;
    const rect = () => c.getBoundingClientRect();

    const onDown = (e: MouseEvent) => {
      const r = rect(); const mx = (e.clientX - r.left) * (W / r.width); const my = (e.clientY - r.top) * (H / r.height);
      if (Math.hypot(mx - SLING.x, my - SLING.y) < 40 && !s.proj && s.shots > 0) { s.dragging = true; s.dx = 0; s.dy = 0; }
    };
    const onMove = (e: MouseEvent) => {
      if (!s.dragging) return;
      const r = rect(); const mx = (e.clientX - r.left) * (W / r.width); const my = (e.clientY - r.top) * (H / r.height);
      s.dx = SLING.x - mx; s.dy = SLING.y - my;
      const d = Math.hypot(s.dx, s.dy); if (d > 60) { s.dx *= 60 / d; s.dy *= 60 / d; }
    };
    const onUp = () => {
      if (!s.dragging) return; s.dragging = false;
      s.proj = { x: SLING.x, y: SLING.y, vx: s.dx * 0.2, vy: s.dy * 0.2 };
      s.shots--;
    };

    c.addEventListener("mousedown", onDown); c.addEventListener("mousemove", onMove);
    c.addEventListener("mouseup", onUp);

    let raf: number;
    const loop = () => {
      ctx.fillStyle = "#0a0e1a"; ctx.fillRect(0, 0, W, H);
      // ground
      ctx.fillStyle = "#1a3a20"; ctx.fillRect(0, H - 20, W, 20);
      // sling
      ctx.fillStyle = "#8b5e3c"; ctx.fillRect(SLING.x - 3, SLING.y - 30, 6, 40);
      if (s.dragging) {
        ctx.strokeStyle = "#c8a060"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(SLING.x, SLING.y - 20);
        ctx.lineTo(SLING.x - s.dx, SLING.y - s.dy); ctx.stroke();
        ctx.fillStyle = "#ff4444"; ctx.beginPath();
        ctx.arc(SLING.x - s.dx, SLING.y - s.dy, 8, 0, Math.PI * 2); ctx.fill();
      }
      // projectile
      if (s.proj) {
        s.proj.x += s.proj.vx; s.proj.y -= s.proj.vy; s.proj.vy -= G;
        ctx.fillStyle = "#ff4444"; ctx.beginPath();
        ctx.arc(s.proj.x, s.proj.y, 8, 0, Math.PI * 2); ctx.fill();
        // collision with blocks
        s.blocks = s.blocks.filter(b => {
          if (s.proj!.x + 8 > b.x && s.proj!.x - 8 < b.x + b.w && s.proj!.y + 8 > b.y - b.h && s.proj!.y - 8 < b.y) {
            s.score += 100; playScore(); setScore(s.score); return false;
          }
          return true;
        });
        if (s.proj.y > H || s.proj.x > W || s.proj.x < 0) s.proj = null;
      }
      // blocks
      s.blocks.forEach(b => {
        ctx.fillStyle = "#c8a060"; ctx.fillRect(b.x, b.y - b.h, b.w, b.h);
        ctx.strokeStyle = "#8b5e3c"; ctx.strokeRect(b.x, b.y - b.h, b.w, b.h);
      });
      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Score: ${s.score}`, 10, 20);
      ctx.fillText(`Shots: ${s.shots}`, 10, 38);
      // check end
      if (!s.proj && (s.shots <= 0 || s.blocks.length === 0) && !s.over) {
        if (s.blocks.length === 0) s.score += 500;
        s.over = true; playScore(); setScore(s.score); playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(s.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mousemove", onMove); c.removeEventListener("mouseup", onUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border bg-background w-full max-w-[500px] aspect-[4/3]" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Drag slingshot to aim & release to fling!</p>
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
