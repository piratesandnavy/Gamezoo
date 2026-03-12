import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playSelect, playScore, playMatch, playGameOver } from "@/lib/game-sounds";

const COLS = 6, ROWS = 6, CS = 50;
const W = COLS * CS, H = ROWS * CS + 40;
const DOT_COLORS = ["#f44336", "#2196f3", "#4caf50", "#ff9800", "#9c27b0"];

function makeGrid(): number[][] {
  return Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => Math.floor(Math.random() * DOT_COLORS.length)));
}

export default function DotLink({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({ grid: makeGrid(), chain: [] as [number, number][], score: 0, moves: 30, over: false, dragging: false });

  const reset = () => {
    s.current = { grid: makeGrid(), chain: [], score: 0, moves: 30, over: false, dragging: false };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  const clearChain = () => {
    const st = s.current;
    if (st.chain.length < 2) { st.chain = []; return; }
    playSelect();
    // check if it forms a loop (first and last adjacent)
    const isLoop = st.chain.length >= 4 &&
      Math.abs(st.chain[0][0] - st.chain[st.chain.length-1][0]) + Math.abs(st.chain[0][1] - st.chain[st.chain.length-1][1]) === 1;

    if (isLoop) {
      // clear ALL dots of this color
      const color = st.grid[st.chain[0][0]][st.chain[0][1]];
      let count = 0;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (st.grid[r][c] === color) { st.grid[r][c] = -1; count++; }
      }
      st.score += count * 20; st.moves--; playMatch();
    } else if (st.chain.length >= 2) {
      st.chain.forEach(([r, c]) => { st.grid[r][c] = -1; });
      st.score += st.chain.length * 10 + (st.chain.length > 4 ? st.chain.length * 15 : 0); playScore();
      st.moves--;
    }
    setScore(st.score);
    st.chain = [];

    // gravity
    for (let c = 0; c < COLS; c++) {
      let empty = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) { if (st.grid[r][c] >= 0) { st.grid[empty][c] = st.grid[r][c]; if (empty !== r) st.grid[r][c] = -1; empty--; } }
      for (let r = empty; r >= 0; r--) st.grid[r][c] = Math.floor(Math.random() * DOT_COLORS.length);
    }

    if (st.moves <= 0 && !st.over) {
      st.over = true; playGameOver(); setGameOver(true);
      if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
    }
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();

    const getCell = (e: MouseEvent): [number, number] | null => {
      const r = rect(); const mx = (e.clientX - r.left) * (W / r.width); const my = (e.clientY - r.top) * (H / r.height) - 40;
      const col = Math.floor(mx / CS); const row = Math.floor(my / CS);
      if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return null;
      return [row, col];
    };
    const onDown = (e: MouseEvent) => { const cell = getCell(e); if (!cell) return; st.dragging = true; st.chain = [cell]; };
    const onMove = (e: MouseEvent) => {
      if (!st.dragging) return;
      const cell = getCell(e); if (!cell) return;
      const [r, c2] = cell;
      // allow backtrack
      if (st.chain.length >= 2) {
        const prev = st.chain[st.chain.length - 2];
        if (prev[0] === r && prev[1] === c2) { st.chain.pop(); return; }
      }
      if (st.chain.some(([cr, cc]) => cr === r && cc === c2)) return;
      const last = st.chain[st.chain.length - 1];
      if (Math.abs(last[0] - r) + Math.abs(last[1] - c2) !== 1) return;
      if (st.grid[r][c2] !== st.grid[st.chain[0][0]][st.chain[0][1]]) return;
      st.chain.push(cell);
    };
    const onUp = () => { st.dragging = false; clearChain(); };
    c.addEventListener("mousedown", onDown); c.addEventListener("mousemove", onMove); c.addEventListener("mouseup", onUp);

    let raf: number;
    const loop = () => {
      ctx.fillStyle = "#fafafa"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#333"; ctx.font = "bold 13px monospace";
      ctx.fillText(`Score: ${st.score}`, 8, 24); ctx.fillText(`Moves: ${st.moves}`, W - 95, 24);

      // grid
      for (let r = 0; r < ROWS; r++) for (let c2 = 0; c2 < COLS; c2++) {
        const cx = c2 * CS + CS / 2, cy = r * CS + 40 + CS / 2;
        const inChain = st.chain.some(([cr, cc]) => cr === r && cc === c2);
        if (st.grid[r][c2] >= 0) {
          ctx.fillStyle = DOT_COLORS[st.grid[r][c2]];
          ctx.globalAlpha = inChain ? 1 : 0.7;
          ctx.beginPath(); ctx.arc(cx, cy, inChain ? 14 : 11, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
      // chain line
      if (st.chain.length > 1) {
        ctx.strokeStyle = DOT_COLORS[st.grid[st.chain[0][0]][st.chain[0][1]]] || "#999";
        ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.globalAlpha = 0.5;
        ctx.beginPath();
        st.chain.forEach(([r, c2], i) => {
          const cx = c2 * CS + CS / 2, cy = r * CS + 40 + CS / 2;
          i === 0 ? ctx.moveTo(cx, cy) : ctx.lineTo(cx, cy);
        });
        ctx.stroke(); ctx.globalAlpha = 1;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mousemove", onMove); c.removeEventListener("mouseup", onUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[375px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Connect same-color dots! Make a loop to clear ALL of that color! ⚫</p>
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
