import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 400, H = 350;
const FRUITS = ["🍎", "🍊", "🍋", "🍉", "🍇", "🍓", "🥝"];

interface Fruit { x: number; y: number; vx: number; vy: number; emoji: string; sliced: boolean; bomb: boolean }

export default function SliceStorm({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const diffRef = useRef({ speedMult: 0.6, enemyMult: 0.5 });
  const s = useRef({
    fruits: [] as Fruit[], score: 0, lives: 3, over: false, mouseDown: false, mx: 0, my: 0, pmx: 0, pmy: 0,
    timer: 0, trail: [] as { x: number; y: number; t: number }[]
  });

  const difficulty = useDifficulty(score, baseDifficulty);
  // Keep ref in sync for canvas loop
  diffRef.current = { speedMult: difficulty.speedMultiplier, enemyMult: difficulty.enemyMultiplier };

  const reset = () => {
    s.current = { fruits: [], score: 0, lives: 3, over: false, mouseDown: false, mx: 0, my: 0, pmx: 0, pmy: 0, timer: 0, trail: [] };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();

    const onDown = (e: MouseEvent) => { st.mouseDown = true; const r = rect(); st.mx = st.pmx = (e.clientX - r.left) * (W / r.width); st.my = st.pmy = (e.clientY - r.top) * (H / r.height); };
    const onMove = (e: MouseEvent) => { const r = rect(); st.pmx = st.mx; st.pmy = st.my; st.mx = (e.clientX - r.left) * (W / r.width); st.my = (e.clientY - r.top) * (H / r.height); };
    const onUp = () => { st.mouseDown = false; };
    c.addEventListener("mousedown", onDown); c.addEventListener("mousemove", onMove); c.addEventListener("mouseup", onUp);

    let raf: number;
    const loop = () => {
      st.timer++;
      const { speedMult, enemyMult } = diffRef.current;
      // Spawn rate: slower at chill, faster at insane
      const spawnInterval = Math.max(15, Math.round(45 / speedMult));
      if (st.timer % spawnInterval === 0) {
        const count = Math.max(1, Math.round((1 + Math.floor(st.score / 300)) * enemyMult));
        // Bomb probability scales with difficulty
        const bombChance = 0.05 + (speedMult - 0.6) * 0.08;
        for (let i = 0; i < count; i++) {
          const isBomb = Math.random() < bombChance;
          st.fruits.push({
            x: 40 + Math.random() * (W - 80), y: H + 20,
            vx: (Math.random() - 0.5) * 3,
            vy: -(4 + Math.random() * 2) * speedMult,
            emoji: isBomb ? "💣" : FRUITS[Math.floor(Math.random() * FRUITS.length)],
            sliced: false, bomb: isBomb
          });
        }
      }

      // physics
      st.fruits.forEach(f => { f.x += f.vx; f.y += f.vy; f.vy += 0.15; });

      // slice detection
      if (st.mouseDown) {
        st.trail.push({ x: st.mx, y: st.my, t: st.timer });
        const dx = st.mx - st.pmx, dy = st.my - st.pmy;
        if (Math.hypot(dx, dy) > 3) {
          st.fruits.forEach(f => {
            if (!f.sliced && Math.hypot(st.mx - f.x, st.my - f.y) < 25) {
              f.sliced = true;
              if (f.bomb) { playHit(); st.lives--; if (st.lives <= 0 && !st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } } }
              else { st.score += 50; playScore(); setScore(st.score); }
            }
          });
        }
      }
      st.trail = st.trail.filter(t => st.timer - t.t < 10);

      // missed fruits
      st.fruits.forEach(f => {
        if (!f.sliced && !f.bomb && f.y > H + 40) { playHit(); st.lives--; f.sliced = true; }
      });
      if (st.lives <= 0 && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }
      st.fruits = st.fruits.filter(f => f.y < H + 60 || !f.sliced);

      // draw
      ctx.fillStyle = "#1a1a2e"; ctx.fillRect(0, 0, W, H);
      if (st.trail.length > 1) {
        ctx.strokeStyle = "rgba(0,255,255,0.5)"; ctx.lineWidth = 3; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(st.trail[0].x, st.trail[0].y);
        st.trail.forEach(t => ctx.lineTo(t.x, t.y)); ctx.stroke();
      }
      st.fruits.forEach(f => {
        if (f.sliced && !f.bomb) {
          ctx.globalAlpha = 0.4; ctx.font = "28px sans-serif"; ctx.fillText(f.emoji, f.x - 14, f.y + 10); ctx.globalAlpha = 1;
        } else if (!f.sliced) {
          ctx.font = "28px sans-serif"; ctx.fillText(f.emoji, f.x - 14, f.y + 10);
        }
      });
      ctx.fillStyle = "#fff"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 24);
      ctx.fillText(`❤️`.repeat(st.lives), W - 70, 24);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mousemove", onMove); c.removeEventListener("mouseup", onUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      {started && !gameOver && (
        <div className="flex items-center justify-center w-full max-w-[500px]">
          <DifficultyBadge difficulty={difficulty} />
        </div>
      )}
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border bg-background w-full max-w-[500px] aspect-[8/7]" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Swipe mouse across fruits to slice! Avoid 💣</p>
           <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
           <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">START</button>
          <p className="text-xs text-muted-foreground/70">⚡ Starts slow, gets intense as you score!</p>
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
