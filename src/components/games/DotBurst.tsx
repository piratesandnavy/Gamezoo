import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCapture, playScore, playVictory, playGameOver } from "@/lib/game-sounds";

const COLS = 8, ROWS = 10, CS = 36;
const W = COLS * CS, H = ROWS * CS + 40;
const BUBBLE_COLORS = ["#f44336", "#2196f3", "#4caf50", "#ff9800", "#9c27b0", "#00bcd4"];

function makeGrid(): number[][] {
  return Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => Math.floor(Math.random() * BUBBLE_COLORS.length)));
}

function floodFill(grid: number[][], r: number, c: number, color: number, visited: Set<string>): [number, number][] {
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return [];
  const key = `${r},${c}`;
  if (visited.has(key) || grid[r][c] !== color) return [];
  visited.add(key);
  const cells: [number, number][] = [[r, c]];
  cells.push(...floodFill(grid, r - 1, c, color, visited));
  cells.push(...floodFill(grid, r + 1, c, color, visited));
  cells.push(...floodFill(grid, r, c - 1, color, visited));
  cells.push(...floodFill(grid, r, c + 1, color, visited));
  return cells;
}

export default function DotBurst({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({ grid: makeGrid(), score: 0, over: false, pops: 0, maxPops: 40 });

  const reset = () => {
    s.current = { grid: makeGrid(), score: 0, over: false, pops: 0, maxPops: 40 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  const checkGameOver = () => {
    const st = s.current;
    // check if any cluster of 2+ exists
    const visited = new Set<string>();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (st.grid[r][c] >= 0 && !visited.has(`${r},${c}`)) {
        const cluster = floodFill(st.grid, r, c, st.grid[r][c], visited);
        if (cluster.length >= 2) return false;
      }
    }
    return true;
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();

    const onClick = (e: MouseEvent) => {
      if (st.over) return;
      const r = rect(); const mx = (e.clientX - r.left) * (W / r.width); const my = (e.clientY - r.top) * (H / r.height) - 40;
      const col = Math.floor(mx / CS); const row = Math.floor(my / CS);
      if (row < 0 || row >= ROWS || col < 0 || col >= COLS || st.grid[row][col] < 0) return;

      const cluster = floodFill(st.grid, row, col, st.grid[row][col], new Set());
      if (cluster.length < 2) return;

      const pts = cluster.length * cluster.length * 5;
      st.score += pts; setScore(st.score); st.pops++; cluster.length > 4 ? playScore() : playCapture();
      cluster.forEach(([r2, c2]) => { st.grid[r2][c2] = -1; });

      // gravity
      for (let c2 = 0; c2 < COLS; c2++) {
        let empty = ROWS - 1;
        for (let r2 = ROWS - 1; r2 >= 0; r2--) { if (st.grid[r2][c2] >= 0) { st.grid[empty][c2] = st.grid[r2][c2]; if (empty !== r2) st.grid[r2][c2] = -1; empty--; } }
        for (let r2 = empty; r2 >= 0; r2--) st.grid[r2][c2] = -1; // don't refill - clear mode
      }

      // compact columns left
      const nonEmpty = [];
      for (let c2 = 0; c2 < COLS; c2++) {
        if (st.grid[ROWS - 1][c2] >= 0) nonEmpty.push(c2);
      }

      if (checkGameOver() || st.pops >= st.maxPops) {
        // bonus for clearing board
        let remaining = 0;
        st.grid.forEach(row => row.forEach(v => { if (v >= 0) remaining++; }));
        if (remaining === 0) { st.score += 500; playVictory(); } else { playGameOver(); }
        st.over = true; setGameOver(true); setScore(st.score);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      ctx.fillStyle = "#f5f5f5"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#333"; ctx.font = "bold 12px monospace";
      ctx.fillText(`Score: ${st.score}`, 8, 22);
      ctx.fillText(`Pops: ${st.pops}/${st.maxPops}`, W - 100, 22);

      for (let r = 0; r < ROWS; r++) for (let c2 = 0; c2 < COLS; c2++) {
        if (st.grid[r][c2] < 0) continue;
        const cx = c2 * CS + CS / 2, cy = r * CS + 40 + CS / 2;
        ctx.fillStyle = BUBBLE_COLORS[st.grid[r][c2]];
        ctx.beginPath(); ctx.arc(cx, cy, CS / 2 - 3, 0, Math.PI * 2); ctx.fill();
        // highlight
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.beginPath(); ctx.arc(cx - 3, cy - 3, CS / 4 - 2, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[360px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Tap clusters of 2+ same-color bubbles to pop them! Bigger = more points! 🫧</p>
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
