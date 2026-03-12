import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playJump, playScore } from "@/lib/game-sounds";

const W = 420, H = 280;

interface Building { x: number; w: number; h: number }

export default function RoofLeap({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    px: 60, py: 0, vy: 0, onRoof: true,
    buildings: [] as Building[],
    score: 0, over: false, timer: 0, speed: 4, distance: 0
  });

  const initBuildings = () => {
    const b: Building[] = [];
    let x = 0;
    for (let i = 0; i < 10; i++) {
      const w = 60 + Math.random() * 80;
      const h = 80 + Math.random() * 100;
      b.push({ x, w, h });
      x += w + 20 + Math.random() * 40;
    }
    return b;
  };

  const reset = () => {
    const b = initBuildings();
    s.current = { px: 60, py: H - b[0].h - 16, vy: 0, onRoof: true, buildings: b, score: 0, over: false, timer: 0, speed: 4, distance: 0 };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    if (st.buildings.length === 0) { st.buildings = initBuildings(); st.py = H - st.buildings[0].h - 16; }

    const onClick = () => {
      if (st.over) return;
      if (st.onRoof) { playJump(); st.vy = -8; st.onRoof = false; }
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.timer++; st.distance += st.speed * 0.1;

      st.vy += 0.35; st.py += st.vy;

      // scroll
      st.buildings.forEach(b => { b.x -= st.speed; });

      // spawn new buildings
      const last = st.buildings[st.buildings.length - 1];
      if (last && last.x + last.w < W + 100) {
        const w = 50 + Math.random() * 70;
        const h = 60 + Math.random() * 120;
        const gap = 25 + Math.random() * 50 + Math.min(st.distance * 0.3, 30);
        st.buildings.push({ x: last.x + last.w + gap, w, h });
      }
      st.buildings = st.buildings.filter(b => b.x + b.w > -10);

      // roof collision
      st.onRoof = false;
      if (st.vy >= 0) {
        st.buildings.forEach(b => {
          const roofY = H - b.h;
          if (st.px + 12 > b.x && st.px - 4 < b.x + b.w && st.py + 16 > roofY && st.py + 16 < roofY + 12) {
            st.py = roofY - 16; st.vy = 0; st.onRoof = true;
          }
        });
      }

      // fell off
      if (st.py > H + 30) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      st.speed = 4 + st.distance * 0.003;
      if (st.timer % 6 === 0) { st.score++; playScore(); setScore(st.score); }

      // draw
      ctx.fillStyle = "#78909c"; ctx.fillRect(0, 0, W, H);

      // rain
      ctx.strokeStyle = "rgba(200,220,240,0.3)"; ctx.lineWidth = 1;
      for (let i = 0; i < 20; i++) {
        const rx = (i * 31 + st.timer * 3) % W;
        const ry = (i * 23 + st.timer * 8) % H;
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 2, ry + 8); ctx.stroke();
      }

      // buildings
      st.buildings.forEach(b => {
        const roofY = H - b.h;
        // building body
        ctx.fillStyle = "#37474f"; ctx.fillRect(b.x, roofY, b.w, b.h);
        ctx.fillStyle = "#455a64"; ctx.fillRect(b.x + 2, roofY, b.w - 4, 3);
        // windows
        ctx.fillStyle = "rgba(255,235,59,0.4)";
        for (let wy = roofY + 10; wy < H - 10; wy += 18) {
          for (let wx = b.x + 8; wx < b.x + b.w - 8; wx += 14) {
            if (Math.random() > 0.3) ctx.fillRect(wx, wy, 7, 10);
          }
        }
      });

      // ground
      ctx.fillStyle = "#263238"; ctx.fillRect(0, H - 5, W, 5);

      // player
      if (!st.over) {
        ctx.font = "18px sans-serif";
        ctx.fillText(st.onRoof ? "🏃" : "🦸", st.px - 8, st.py + 16);
      }

      ctx.fillStyle = "#fff"; ctx.font = "bold 14px monospace";
      ctx.fillText(`${st.score}`, W / 2 - 10, 22);
      ctx.fillText(`${Math.floor(st.distance)}m`, W - 55, 22);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[525px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">One-button to jump between rooftops! Don't fall! 🏃</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">RUN!</button>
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
