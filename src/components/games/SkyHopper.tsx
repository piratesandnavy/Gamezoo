import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 300, H = 400, PR = 10;

interface Plat { x: number; y: number; w: number; moving?: number }
interface Fuel { x: number; y: number; taken: boolean }

export default function SkyHopper({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    px: W / 2, py: H * 0.6, vy: -6, fuel: 100, boosting: false,
    plats: Array.from({ length: 12 }, (_, i) => ({ x: Math.random() * (W - 60), y: H - i * 55, w: 55 + Math.random() * 20, moving: Math.random() < 0.2 ? (Math.random() - 0.5) * 2 : undefined })) as Plat[],
    fuels: [] as Fuel[], maxH: 0, score: 0, over: false, keys: new Set<string>()
  });

  const reset = () => {
    s.current = {
      px: W / 2, py: H * 0.6, vy: -6, fuel: 100, boosting: false,
      plats: Array.from({ length: 12 }, (_, i) => ({ x: Math.random() * (W - 60), y: H - i * 55, w: 55 + Math.random() * 20, moving: Math.random() < 0.2 ? (Math.random() - 0.5) * 2 : undefined })),
      fuels: [], maxH: 0, score: 0, over: false, keys: new Set()
    };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const st = s.current;
    const onKey = (e: KeyboardEvent) => { st.keys.add(e.key); if (e.key === " ") e.preventDefault(); };
    const onKeyUp = (e: KeyboardEvent) => { st.keys.delete(e.key); };
    window.addEventListener("keydown", onKey); window.addEventListener("keyup", onKeyUp);
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;

    let raf: number;
    const loop = () => {
      if (st.keys.has("ArrowLeft") || st.keys.has("a")) st.px -= 4;
      if (st.keys.has("ArrowRight") || st.keys.has("d")) st.px += 4;
      st.boosting = (st.keys.has(" ") || st.keys.has("ArrowUp")) && st.fuel > 0;
      if (st.boosting) { st.vy -= 0.6; st.fuel = Math.max(0, st.fuel - 0.8); }
      if (st.px < 0) st.px = W; if (st.px > W) st.px = 0;

      st.vy += 0.22; st.py += st.vy;

      // moving platforms
      st.plats.forEach(p => { if (p.moving) { p.x += p.moving; if (p.x < 0 || p.x + p.w > W) p.moving = -p.moving; } });

      // scroll
      if (st.py < H * 0.35) {
        const sh = H * 0.35 - st.py; st.py = H * 0.35;
        st.plats.forEach(p => p.y += sh); st.fuels.forEach(f => f.y += sh);
        st.maxH += sh; st.score = Math.floor(st.maxH / 8); playScore(); setScore(st.score);
        st.plats = st.plats.filter(p => p.y < H + 20);
        st.fuels = st.fuels.filter(f => f.y < H + 20);
        while (st.plats.length < 10) {
          const topY = Math.min(...st.plats.map(p => p.y));
          const np: Plat = { x: Math.random() * (W - 50), y: topY - 45 - Math.random() * 30, w: 40 + Math.random() * 25, moving: Math.random() < 0.25 ? (Math.random() - 0.5) * 2 : undefined };
          st.plats.push(np);
          if (Math.random() < 0.25) st.fuels.push({ x: np.x + np.w / 2, y: np.y - 20, taken: false });
        }
      }

      // land
      if (st.vy > 0) {
        for (const p of st.plats) {
          if (st.px > p.x - PR && st.px < p.x + p.w + PR && st.py + PR > p.y && st.py + PR < p.y + 8 + st.vy + 2) {
            st.py = p.y - PR; st.vy = -6;
          }
        }
      }

      // fuel pickups
      st.fuels.forEach(f => {
        if (!f.taken && Math.hypot(st.px - f.x, st.py - f.y) < 18) { f.taken = true; st.fuel = Math.min(100, st.fuel + 30); }
      });

      // fall
      if (st.py > H + 50 && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      // draw
      ctx.fillStyle = "#0d1b2a"; ctx.fillRect(0, 0, W, H);
      // stars
      for (let i = 0; i < 30; i++) { ctx.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.3})`; ctx.fillRect((i * 47) % W, (i * 73 + st.maxH * 0.1) % H, 1, 1); }
      // plats
      st.plats.forEach(p => { ctx.fillStyle = p.moving ? "#5c6bc0" : "#37474f"; ctx.fillRect(p.x, p.y, p.w, 8); });
      // fuels
      st.fuels.forEach(f => { if (f.taken) return; ctx.fillStyle = "#ffd600"; ctx.font = "14px sans-serif"; ctx.fillText("⚡", f.x - 7, f.y + 5); });
      // player
      ctx.fillStyle = st.boosting ? "#ff9100" : "#42a5f5";
      ctx.beginPath(); ctx.arc(st.px, st.py, PR, 0, Math.PI * 2); ctx.fill();
      if (st.boosting) { ctx.fillStyle = "#ff6d00"; ctx.beginPath(); ctx.moveTo(st.px - 4, st.py + PR); ctx.lineTo(st.px + 4, st.py + PR); ctx.lineTo(st.px, st.py + PR + 12); ctx.fill(); }
      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 13px monospace"; ctx.fillText(`${st.score}m`, 10, 20);
      ctx.fillStyle = "#333"; ctx.fillRect(W - 60, 8, 50, 8);
      ctx.fillStyle = st.fuel > 25 ? "#ffd600" : "#ff5252"; ctx.fillRect(W - 60, 8, st.fuel / 2, 8);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", onKey); window.removeEventListener("keyup", onKeyUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[375px] aspect-[3/4]" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">← → to move. SPACE for jetpack boost!</p>
          <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">START</button>
        </motion.div>
      )}
      {gameOver && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-lg text-foreground">Height: {score}m</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
