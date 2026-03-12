import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 280, H = 420;

interface Plat { x: number; y: number; w: number; type: "solid" | "ice" | "vanish" | "trampoline" }
interface Star { x: number; y: number; collected: boolean }

export default function SketchHop({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    px: W / 2, py: H - 50, vy: -7, mouseX: W / 2,
    plats: [] as Plat[], stars: [] as Star[],
    score: 0, over: false, height: 0
  });

  const initPlats = () => {
    const plats: Plat[] = [];
    for (let i = 0; i < 18; i++) {
      plats.push({ x: Math.random() * (W - 50), y: H - 30 - i * 42, w: 50, type: "solid" });
    }
    return plats;
  };

  const reset = () => {
    s.current = { px: W / 2, py: H - 50, vy: -7, mouseX: W / 2, plats: initPlats(), stars: [], score: 0, over: false, height: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    if (st.plats.length === 0) st.plats = initPlats();

    const onMove = (e: MouseEvent) => { const r = c.getBoundingClientRect(); st.mouseX = (e.clientX - r.left) * (W / r.width); };
    const onTouch = (e: TouchEvent) => { const r = c.getBoundingClientRect(); st.mouseX = (e.touches[0].clientX - r.left) * (W / r.width); };
    c.addEventListener("mousemove", onMove); c.addEventListener("touchmove", onTouch);

    let raf: number;
    const loop = () => {
      st.px += (st.mouseX - st.px) * 0.12;
      if (st.px < 0) st.px = W; if (st.px > W) st.px = 0;

      st.vy += 0.22; st.py += st.vy;

      if (st.vy > 0) {
        st.plats.forEach(p => {
          if (st.px + 8 > p.x && st.px - 8 < p.x + p.w && st.py + 14 > p.y && st.py + 14 < p.y + 8) {
            if (p.type === "vanish") { p.y = 99999; st.vy = -7; }
            else if (p.type === "trampoline") { st.vy = -11; }
            else if (p.type === "ice") { st.px += (Math.random() - 0.5) * 20; st.vy = -7; }
            else { st.vy = -7; }
          }
        });
      }

      if (st.py < H * 0.35) {
        const diff = H * 0.35 - st.py;
        st.py = H * 0.35;
        st.plats.forEach(p => { p.y += diff; });
        st.stars.forEach(star => { star.y += diff; });
        st.height += diff;
      }

      const curScore = Math.floor(st.height / 10);
      if (curScore > st.score) { st.score = curScore; setScore(st.score); }

      const topY = Math.min(...st.plats.map(p => p.y));
      if (topY > -20) {
        const rng = Math.random();
        const type: Plat["type"] = rng < 0.5 ? "solid" : rng < 0.7 ? "ice" : rng < 0.85 ? "vanish" : "trampoline";
        const gap = 38 + Math.random() * 20 + Math.min(st.height * 0.01, 15);
        st.plats.push({ x: Math.random() * (W - 50), y: topY - gap, w: type === "vanish" ? 40 : 50, type });
        if (Math.random() < 0.2) st.stars.push({ x: Math.random() * (W - 20), y: topY - gap - 20, collected: false });
      }

      st.plats = st.plats.filter(p => p.y < H + 20);
      st.stars = st.stars.filter(star => star.y < H + 20);

      st.stars.forEach(star => {
        if (!star.collected && Math.hypot(st.px - star.x, st.py - star.y) < 18) {
          star.collected = true; st.score += 50; playScore(); setScore(st.score);
        }
      });

      if (st.py > H + 20) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      // draw - sketch/notebook style
      ctx.fillStyle = "#fefefe"; ctx.fillRect(0, 0, W, H);
      // ruled lines
      ctx.strokeStyle = "rgba(100,149,237,0.12)"; ctx.lineWidth = 0.5;
      for (let i = 0; i < H; i += 24) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke(); }
      // margin
      ctx.strokeStyle = "rgba(255,100,100,0.15)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(35, 0); ctx.lineTo(35, H); ctx.stroke();

      st.plats.forEach(p => {
        if (p.y < -10 || p.y > H + 10) return;
        const colors = { solid: "#333", ice: "#64b5f6", vanish: "#bdbdbd", trampoline: "#ff7043" };
        ctx.strokeStyle = colors[p.type]; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y + 4);
        // sketchy line
        for (let i = 0; i < p.w; i += 5) ctx.lineTo(p.x + i + (Math.random() - 0.5) * 2, p.y + 4 + (Math.random() - 0.5) * 2);
        ctx.lineTo(p.x + p.w, p.y + 4); ctx.stroke();
      });

      st.stars.forEach(star => {
        if (star.collected) return;
        ctx.font = "14px sans-serif"; ctx.fillText("⭐", star.x - 6, star.y + 6);
      });

      if (!st.over) {
        ctx.font = "20px sans-serif"; ctx.fillText("✏️", st.px - 10, st.py + 14);
      }

      ctx.fillStyle = "#333"; ctx.font = "bold 13px monospace";
      ctx.fillText(`${st.score}`, W / 2 - 12, 20);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousemove", onMove); c.removeEventListener("touchmove", onTouch); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[350px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Move to hop higher on sketch platforms! Collect stars! ✏️</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">HOP!</button>
        </motion.div>
      )}
      {gameOver && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-lg text-foreground">Height: {score}</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
