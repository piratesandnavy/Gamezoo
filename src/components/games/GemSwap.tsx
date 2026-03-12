import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playSelect, playMatch, playInvalid, playScore, playGameOver } from "@/lib/game-sounds";

const COLS = 8, ROWS = 8, CS = 40;
const W = COLS * CS, H = ROWS * CS + 40;
const GEMS = ["💎", "🔴", "🟢", "🔵", "🟡", "🟣", "🟠"];

function makeGrid(): number[][] {
  const g: number[][] = [];
  for (let r = 0; r < ROWS; r++) {
    g[r] = [];
    for (let c = 0; c < COLS; c++) g[r][c] = Math.floor(Math.random() * GEMS.length);
  }
  return g;
}

function findMatches(grid: number[][]): [number, number][] {
  const m = new Set<string>();
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS - 2; c++) {
    if (grid[r][c] >= 0 && grid[r][c] === grid[r][c + 1] && grid[r][c] === grid[r][c + 2]) { m.add(`${r},${c}`); m.add(`${r},${c + 1}`); m.add(`${r},${c + 2}`); }
  }
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS - 2; r++) {
    if (grid[r][c] >= 0 && grid[r][c] === grid[r + 1][c] && grid[r][c] === grid[r + 2][c]) { m.add(`${r},${c}`); m.add(`${r + 1},${c}`); m.add(`${r + 2},${c}`); }
  }
  return [...m].map(s => { const [r, c] = s.split(",").map(Number); return [r, c]; });
}

export default function GemSwap({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({ grid: makeGrid(), sel: null as [number, number] | null, score: 0, moves: 30, over: false, animating: false });

  const reset = () => {
    s.current = { grid: makeGrid(), sel: null, score: 0, moves: 30, over: false, animating: false };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  const processMatches = () => {
    const st = s.current;
    const matches = findMatches(st.grid);
    if (matches.length === 0) {
      if (st.moves <= 0 && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }
      st.animating = false;
      return;
    }
    st.animating = true;
    matches.forEach(([r, c]) => { st.grid[r][c] = -1; });
    st.score += matches.length * 30; playMatch(); setScore(st.score);
    // gravity
    setTimeout(() => {
      for (let c = 0; c < COLS; c++) {
        let empty = ROWS - 1;
        for (let r = ROWS - 1; r >= 0; r--) {
          if (st.grid[r][c] >= 0) { st.grid[empty][c] = st.grid[r][c]; if (empty !== r) st.grid[r][c] = -1; empty--; }
        }
        for (let r = empty; r >= 0; r--) st.grid[r][c] = Math.floor(Math.random() * GEMS.length);
      }
      setTimeout(() => processMatches(), 150);
    }, 200);
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();
    // clear initial matches
    let init = findMatches(st.grid);
    while (init.length > 0) { st.grid = makeGrid(); init = findMatches(st.grid); }

    const onClick = (e: MouseEvent) => {
      if (st.animating || st.over) return;
      const r = rect(); const mx = (e.clientX - r.left) * (W / r.width); const my = (e.clientY - r.top) * (H / r.height) - 40;
      const col = Math.floor(mx / CS); const row = Math.floor(my / CS);
      if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return;
      if (!st.sel) { st.sel = [row, col]; playSelect(); return; }
      const [sr, sc] = st.sel;
      if (Math.abs(sr - row) + Math.abs(sc - col) === 1) {
        [st.grid[sr][sc], st.grid[row][col]] = [st.grid[row][col], st.grid[sr][sc]];
        const matches = findMatches(st.grid);
        if (matches.length > 0) { st.moves--; st.sel = null; processMatches(); }
        else { [st.grid[sr][sc], st.grid[row][col]] = [st.grid[row][col], st.grid[sr][sc]]; playInvalid(); st.sel = null; }
      } else { st.sel = [row, col]; playSelect(); }
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      ctx.fillStyle = "#1a1a2e"; ctx.fillRect(0, 0, W, H);
      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 13px monospace";
      ctx.fillText(`Score: ${st.score}`, 8, 26); ctx.fillText(`Moves: ${st.moves}`, W - 100, 26);
      // grid
      for (let r = 0; r < ROWS; r++) for (let c2 = 0; c2 < COLS; c2++) {
        const x = c2 * CS, y = r * CS + 40;
        ctx.fillStyle = (r + c2) % 2 === 0 ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.02)";
        ctx.fillRect(x, y, CS, CS);
        if (st.sel && st.sel[0] === r && st.sel[1] === c2) {
          ctx.strokeStyle = "#ffd600"; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, CS - 2, CS - 2);
        }
        if (st.grid[r][c2] >= 0) { ctx.font = "22px sans-serif"; ctx.fillText(GEMS[st.grid[r][c2]], x + 8, y + 30); }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[400px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click two adjacent gems to swap & match 3+!</p>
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
