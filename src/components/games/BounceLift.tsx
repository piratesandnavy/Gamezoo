import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playBounce, playGameOver, playHit, playJump, playScore } from "@/lib/game-sounds";

const W = 300, H = 450;

interface Platform { x: number; y: number; w: number; type: "normal" | "spring" | "break" | "move"; dx?: number }

export default function BounceLift({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    px: W / 2, py: H - 60, vy: -7, mouseX: W / 2,
    platforms: [] as Platform[], cameraY: 0,
    score: 0, over: false, maxHeight: 0
  });

  const reset = () => {
    const plats: Platform[] = [];
    for (let i = 0; i < 20; i++) {
      plats.push({ x: Math.random() * (W - 60), y: H - 40 - i * 40, w: 55, type: "normal" });
    }
    s.current = { px: W / 2, py: H - 60, vy: -7, mouseX: W / 2, platforms: plats, cameraY: 0, score: 0, over: false, maxHeight: 0 };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    // init platforms
    if (st.platforms.length === 0) {
      for (let i = 0; i < 20; i++) {
        st.platforms.push({ x: Math.random() * (W - 60), y: H - 40 - i * 40, w: 55, type: "normal" });
      }
    }

    const onMove = (e: MouseEvent) => {
      const r = c.getBoundingClientRect();
      st.mouseX = (e.clientX - r.left) * (W / r.width);
    };
    const onTouch = (e: TouchEvent) => {
      const r = c.getBoundingClientRect();
      st.mouseX = (e.touches[0].clientX - r.left) * (W / r.width);
    };
    c.addEventListener("mousemove", onMove);
    c.addEventListener("touchmove", onTouch);

    let raf: number;
    const loop = () => {
      // move toward mouse
      const dx = st.mouseX - st.px;
      st.px += dx * 0.15;
      if (st.px < 0) st.px = W;
      if (st.px > W) st.px = 0;

      // gravity
      st.vy += 0.25;
      st.py += st.vy;

      // move moving platforms
      st.platforms.forEach(p => {
        if (p.type === "move") {
          p.dx = p.dx || 1.5;
          p.x += p.dx;
          if (p.x < 0 || p.x + p.w > W) p.dx = -(p.dx || 1.5);
        }
      });

      // check platform collisions (only when falling)
      if (st.vy > 0) {
        st.platforms.forEach(p => {
          const screenY = p.y - st.cameraY;
          if (st.px + 8 > p.x && st.px - 8 < p.x + p.w &&
              st.py + 16 > screenY && st.py + 16 < screenY + 10) {
            if (p.type === "break") {
              p.y = 99999; // remove
            } else if (p.type === "spring") {
              playJump(); st.vy = -12;
            } else {
              playJump(); st.vy = -7;
            }
          }
        });
      }

      // camera follows player up
      const screenPy = st.py;
      if (screenPy < H * 0.35) {
        const diff = H * 0.35 - screenPy;
        st.cameraY -= diff;
        st.py = H * 0.35;
        st.platforms.forEach(p => { p.y += diff; });
      }

      // height tracking
      const height = Math.floor(-st.cameraY / 10);
      if (height > st.maxHeight) {
        st.maxHeight = height;
        st.score = height;
        playScore(); setScore(st.score);
      }

      // spawn new platforms above
      const topP = Math.min(...st.platforms.map(p => p.y));
      while (topP > -50) {
        const rng = Math.random();
        const type: Platform["type"] = rng < 0.6 ? "normal" : rng < 0.75 ? "spring" : rng < 0.85 ? "break" : "move";
        const gap = 35 + Math.random() * 25 + Math.min(st.maxHeight * 0.05, 20);
        st.platforms.push({
          x: Math.random() * (W - 55), y: Math.min(...st.platforms.map(p => p.y)) - gap,
          w: type === "break" ? 45 : 55, type, dx: type === "move" ? 1.5 : undefined
        });
        break;
      }

      // remove off-screen platforms
      st.platforms = st.platforms.filter(p => p.y < H + 50);

      // fell off screen
      if (st.py > H + 30) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      // draw
      ctx.fillStyle = "#fff8e1"; ctx.fillRect(0, 0, W, H);

      // grid (doodle style)
      ctx.strokeStyle = "rgba(0,0,0,0.04)"; ctx.lineWidth = 0.5;
      for (let i = 0; i < W; i += 20) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, H); ctx.stroke(); }
      for (let i = 0; i < H; i += 20) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(W, i); ctx.stroke(); }

      // platforms
      st.platforms.forEach(p => {
        if (p.y < -10 || p.y > H + 10) return;
        if (p.type === "normal") { ctx.fillStyle = "#4caf50"; }
        else if (p.type === "spring") { ctx.fillStyle = "#2196f3"; }
        else if (p.type === "break") { ctx.fillStyle = "#ff9800"; }
        else { ctx.fillStyle = "#9c27b0"; }
        ctx.fillRect(p.x, p.y, p.w, 8);
        if (p.type === "spring") {
          ctx.fillStyle = "#fff"; ctx.font = "10px sans-serif"; ctx.fillText("🔺", p.x + p.w / 2 - 5, p.y - 2);
        }
      });

      // player
      if (!st.over) {
        ctx.font = "22px sans-serif";
        ctx.fillText(st.vy < 0 ? "🐸" : "🐸", st.px - 11, st.py + 16);
        // nose direction
        ctx.fillStyle = "#4caf50";
        ctx.beginPath();
        ctx.arc(st.px + (st.mouseX > st.px ? 6 : -6), st.py + 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // HUD
      ctx.fillStyle = "#333"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Height: ${st.score}`, 10, 24);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousemove", onMove); c.removeEventListener("touchmove", onTouch); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[375px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Move your mouse to guide the frog! Bounce higher and higher! 🐸</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">JUMP!</button>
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
