import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 300, H = 500;

interface Block { x: number; y: number; w: number; dir: number; placed: boolean }

export default function StackSnap({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    blocks: [{ x: W / 2 - 50, y: H - 30, w: 100, dir: 1, placed: true }] as Block[], currentBlock: null as Block | null,
    score: 0, over: false, speed: 2, scrollY: 0,
    colors: ["#ff5252", "#ff9800", "#ffd600", "#4caf50", "#2196f3", "#9c27b0", "#e91e63", "#00bcd4"]
  });

  const reset = () => {
    const base: Block = { x: W / 2 - 50, y: H - 30, w: 100, dir: 1, placed: true };
    s.current = { blocks: [base], currentBlock: null, score: 0, over: false, speed: 2, scrollY: 0, colors: s.current.colors };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  const spawnBlock = () => {
    const st = s.current;
    if (st.blocks.length === 0) {
      st.blocks.push({ x: W / 2 - 50, y: H - 30, w: 100, dir: 1, placed: true });
    }
    const lastBlock = st.blocks[st.blocks.length - 1];
    st.currentBlock = {
      x: -80, y: lastBlock.y - 25, w: lastBlock.w, dir: 1, placed: false
    };
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    spawnBlock();

    const onClick = () => {
      if (!st.currentBlock || st.over) return;
      const curr = st.currentBlock;
      const last = st.blocks[st.blocks.length - 1];

      // calculate overlap
      const currLeft = curr.x; const currRight = curr.x + curr.w;
      const lastLeft = last.x; const lastRight = last.x + last.w;
      const overlapLeft = Math.max(currLeft, lastLeft);
      const overlapRight = Math.min(currRight, lastRight);

      if (overlapRight <= overlapLeft) {
        // miss - game over
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
        return;
      }

      const newW = overlapRight - overlapLeft;
      const perfect = Math.abs(newW - last.w) < 3;
      curr.x = overlapLeft; curr.w = newW; curr.placed = true;
      st.blocks.push({ ...curr });
      st.score += perfect ? 20 : 10;
      st.speed = Math.min(6, 2 + st.score * 0.03);
      playScore(); setScore(st.score);
      st.currentBlock = null;

      // scroll up
      if (curr.y < st.scrollY + 250) st.scrollY = curr.y - 250;

      spawnBlock();
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      if (st.currentBlock && !st.currentBlock.placed) {
        st.currentBlock.x += st.speed * st.currentBlock.dir;
        if (st.currentBlock.x + st.currentBlock.w > W + 30) st.currentBlock.dir = -1;
        if (st.currentBlock.x < -30) st.currentBlock.dir = 1;
      }

      ctx.fillStyle = "#0a0a1a"; ctx.fillRect(0, 0, W, H);

      // gradient sky
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#0d47a1"); grad.addColorStop(1, "#1a1a2e");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      // draw blocks
      st.blocks.forEach((b, i) => {
        const sy = b.y - st.scrollY;
        if (sy < -30 || sy > H + 30) return;
        const c1 = st.colors[i % st.colors.length];
        ctx.fillStyle = c1; ctx.fillRect(b.x, sy, b.w, 22);
        ctx.fillStyle = "rgba(0,0,0,0.15)"; ctx.fillRect(b.x, sy + 18, b.w, 4);
        ctx.strokeStyle = "rgba(255,255,255,0.1)"; ctx.strokeRect(b.x, sy, b.w, 22);
      });

      // current
      if (st.currentBlock && !st.currentBlock.placed) {
        const sy = st.currentBlock.y - st.scrollY;
        const ci = st.blocks.length % st.colors.length;
        ctx.fillStyle = st.colors[ci]; ctx.fillRect(st.currentBlock.x, sy, st.currentBlock.w, 22);
        ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = 2; ctx.strokeRect(st.currentBlock.x, sy, st.currentBlock.w, 22);
      }

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 24px monospace"; ctx.fillText(`${st.score}`, W / 2 - 15, 40);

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
          <p className="text-muted-foreground text-sm">Tap to place blocks! Align perfectly for bonus! 📦</p>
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
