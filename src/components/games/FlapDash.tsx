import { emitLiveScore } from '@/lib/live-score';
import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useActivePet, buildPetFrames, drawPet } from "@/lib/pet-sprite";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 300, H = 450, G = 0.35, FLAP = -5.5;

interface Pipe { x: number; gapY: number; gapH: number; passed: boolean }

export default function FlapDash({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activePet = useActivePet();
  const petFramesRef = useRef<HTMLCanvasElement[] | null>(null);
  useEffect(() => { petFramesRef.current = buildPetFrames(activePet?.species); }, [activePet?.species]);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    birdY: H / 2, vy: 0, birdX: 70, pipes: [] as Pipe[],
    score: 0, over: false, timer: 0, birdAngle: 0
  });

  const difficulty = useDifficulty(score, baseDifficulty);
  const diffRef = useRef(difficulty);
  diffRef.current = difficulty;

  const reset = () => {
    s.current = { birdY: H / 2, vy: 0, birdX: 70, pipes: [], score: 0, over: false, timer: 0, birdAngle: 0 };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onClick = () => { if (!st.over) st.vy = FLAP; };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      const diff = diffRef.current;
      st.timer++;
      st.vy += G; st.birdY += st.vy;
      st.birdAngle = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, st.vy * 0.08));

      // spawn pipes — faster spawn at higher difficulty
      const spawnRate = Math.max(40, Math.round(90 / diff.speedMultiplier));
      if (st.timer % spawnRate === 0) {
        const gapH = Math.max(70, 130 - st.score * 2 - diff.index * 10);
        st.pipes.push({ x: W + 20, gapY: 80 + Math.random() * (H - 200), gapH, passed: false });
      }

      const speed = (2 + st.score * 0.05) * diff.speedMultiplier;
      st.pipes.forEach(p => { p.x -= speed; });
      st.pipes = st.pipes.filter(p => p.x > -60);

      const br = 12;
      st.pipes.forEach(p => {
        if (st.birdX + br > p.x && st.birdX - br < p.x + 40) {
          if (st.birdY - br < p.gapY || st.birdY + br > p.gapY + p.gapH) {
            if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
          }
        }
        if (!p.passed && p.x + 40 < st.birdX) { p.passed = true; st.score++; playScore(); setScore(st.score); emitLiveScore(st.score); }
      });

      if (st.birdY > H - 20 || st.birdY < 10) {
        if (!st.over) { st.over = true; playGameOver(); setGameOver(true); if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); } }
      }

      // draw
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#4fc3f7"); grad.addColorStop(0.7, "#81d4fa"); grad.addColorStop(1, "#a5d6a7");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "#8d6e63"; ctx.fillRect(0, H - 20, W, 20);
      ctx.fillStyle = "#a5d6a7"; ctx.fillRect(0, H - 25, W, 5);

      st.pipes.forEach(p => {
        ctx.fillStyle = "#43a047"; ctx.fillRect(p.x, 0, 40, p.gapY);
        ctx.fillStyle = "#2e7d32"; ctx.fillRect(p.x - 3, p.gapY - 15, 46, 15);
        ctx.fillStyle = "#43a047"; ctx.fillRect(p.x, p.gapY + p.gapH, 40, H - p.gapY - p.gapH);
        ctx.fillStyle = "#2e7d32"; ctx.fillRect(p.x - 3, p.gapY + p.gapH, 46, 15);
      });

      if (petFramesRef.current) {
        drawPet(ctx, petFramesRef.current, st.timer, st.birdX, st.birdY, 36, { rotate: st.birdAngle, speed: st.vy < 0 ? 3 : 10 });
      } else {
      ctx.save(); ctx.translate(st.birdX, st.birdY); ctx.rotate(st.birdAngle);
      ctx.fillStyle = "#ffd600"; ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(6, -3, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(7, -3, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff5722"; ctx.beginPath(); ctx.moveTo(12, 1); ctx.lineTo(20, 0); ctx.lineTo(12, 4); ctx.fill();
      ctx.fillStyle = "#ffb300";
      const wingY = Math.sin(st.timer * 0.3) * 3;
      ctx.beginPath(); ctx.ellipse(-5, 4 + wingY, 8, 5, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      }

      // score + difficulty label
      ctx.fillStyle = "#fff"; ctx.font = "bold 28px monospace";
      ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.lineWidth = 3;
      ctx.strokeText(`${st.score}`, W / 2 - 10, 50);
      ctx.fillText(`${st.score}`, W / 2 - 10, 50);
      // difficulty indicator
      ctx.fillStyle = diff.level === "insane" ? "#f44" : diff.level === "hard" ? "#f90" : diff.level === "normal" ? "#ff0" : "#4f4";
      ctx.font = "bold 10px monospace";
      ctx.fillText(diff.label.replace(/./u, "").trim(), W - 70, 20);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-h-[70vh]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click to flap! Navigate through the pipes! 🐤</p>
          <p className="text-xs text-muted-foreground/70">⚡ Gets faster as you score!</p>
           <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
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
