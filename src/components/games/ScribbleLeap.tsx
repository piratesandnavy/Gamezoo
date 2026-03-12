import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playJump, playScore } from "@/lib/game-sounds";

const W = 300, H = 400, PW = 50, PH = 8, PLAYER_R = 10, JUMP_V = -7;

interface Plat { x: number; y: number; type: "normal" | "spring" | "break" }

function genPlats(startY: number, count: number): Plat[] {
  return Array.from({ length: count }, (_, i) => ({
    x: Math.random() * (W - PW), y: startY - i * 60 - Math.random() * 30,
    type: Math.random() < 0.15 ? "spring" : Math.random() < 0.1 ? "break" : "normal"
  }));
}

export default function ScribbleLeap({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({ px: W / 2, py: H * 0.7, vy: JUMP_V, plats: genPlats(H, 20), maxH: 0, score: 0, over: false, keys: new Set<string>() });

  const reset = () => {
    s.current = { px: W / 2, py: H * 0.7, vy: JUMP_V, plats: genPlats(H, 20), maxH: 0, score: 0, over: false, keys: new Set() };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const st = s.current;
    const onKey = (e: KeyboardEvent) => { st.keys.add(e.key); };
    const onKeyUp = (e: KeyboardEvent) => { st.keys.delete(e.key); };
    window.addEventListener("keydown", onKey); window.addEventListener("keyup", onKeyUp);

    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    let raf: number;
    const loop = () => {
      // movement
      if (st.keys.has("ArrowLeft") || st.keys.has("a")) st.px -= 4;
      if (st.keys.has("ArrowRight") || st.keys.has("d")) st.px += 4;
      if (st.px < -PLAYER_R) st.px = W + PLAYER_R;
      if (st.px > W + PLAYER_R) st.px = -PLAYER_R;

      st.vy += 0.25; st.py += st.vy;

      // scroll up when player goes above middle
      if (st.py < H * 0.4) {
        const shift = H * 0.4 - st.py;
        st.py = H * 0.4; st.plats.forEach(p => p.y += shift);
        st.maxH += shift; st.score = Math.floor(st.maxH / 10); playScore(); setScore(st.score);
        // remove off-screen, add new
        st.plats = st.plats.filter(p => p.y < H + 20);
        while (st.plats.length < 15) {
          const topY = Math.min(...st.plats.map(p => p.y));
          st.plats.push({ x: Math.random() * (W - PW), y: topY - 50 - Math.random() * 30, type: Math.random() < 0.15 ? "spring" : Math.random() < 0.1 ? "break" : "normal" });
        }
      }

      // land on platforms
      if (st.vy > 0) {
        for (const p of st.plats) {
          if (st.px > p.x - PLAYER_R && st.px < p.x + PW + PLAYER_R && st.py + PLAYER_R > p.y && st.py + PLAYER_R < p.y + PH + st.vy + 2) {
            if (p.type === "break") { st.plats = st.plats.filter(pp => pp !== p); continue; }
            st.py = p.y - PLAYER_R;
            st.vy = p.type === "spring" ? JUMP_V * 1.6 : JUMP_V;
          }
        }
      }

      // fall off
      if (st.py > H + 50 && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      // draw
      ctx.fillStyle = "#fdf6e3"; ctx.fillRect(0, 0, W, H);
      // platforms
      st.plats.forEach(p => {
        ctx.fillStyle = p.type === "spring" ? "#4caf50" : p.type === "break" ? "#e57373" : "#795548";
        ctx.fillRect(p.x, p.y, PW, PH);
      });
      // player
      ctx.fillStyle = "#ff7043";
      ctx.beginPath(); ctx.arc(st.px, st.py, PLAYER_R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "10px sans-serif";
      ctx.fillText(":D", st.px - 6, st.py + 4);
      // HUD
      ctx.fillStyle = "#333"; ctx.font = "bold 14px monospace"; ctx.fillText(`${st.score}m`, 10, 22);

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
          <p className="text-muted-foreground text-sm">← → or A/D to move. Jump higher!</p>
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
