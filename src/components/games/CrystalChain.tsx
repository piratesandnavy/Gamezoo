import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playSelect, playMatch, playScore, playGameOver } from "@/lib/game-sounds";

const COLS = 7, ROWS = 9, CS = 38;
const W = COLS * CS, H = ROWS * CS + 40;
const CRYSTALS = ["🔶", "🔷", "💜", "💚", "❤️", "🧡"];

function makeGrid(): number[][] {
  const g: number[][] = [];
  for (let r = 0; r < ROWS; r++) { g[r] = []; for (let c = 0; c < COLS; c++) g[r][c] = Math.floor(Math.random() * CRYSTALS.length); }
  return g;
}

function findChains(grid: number[][]): [number, number][] {
  const m = new Set<string>();
  // horizontal
  for (let r = 0; r < ROWS; r++) { let c = 0; while (c < COLS) { let end = c; while (end < COLS - 1 && grid[r][end + 1] === grid[r][c] && grid[r][c] >= 0) end++; if (end - c >= 2) for (let i = c; i <= end; i++) m.add(`${r},${i}`); c = end + 1; } }
  // vertical
  for (let c = 0; c < COLS; c++) { let r = 0; while (r < ROWS) { let end = r; while (end < ROWS - 1 && grid[end + 1][c] === grid[r][c] && grid[r][c] >= 0) end++; if (end - r >= 2) for (let i = r; i <= end; i++) m.add(`${i},${c}`); r = end + 1; } }
  return [...m].map(s => { const [r, c] = s.split(",").map(Number); return [r, c]; });
}

export default function CrystalChain({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({ grid: makeGrid(), chain: [] as [number, number][], score: 0, timeLeft: 60, over: false, animating: false, dragging: false });

  const reset = () => {
    s.current = { grid: makeGrid(), chain: [], score: 0, timeLeft: 60, over: false, animating: false, dragging: false };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  const clearChain = () => {
    const st = s.current;
    if (st.chain.length < 3) { st.chain = []; return; }
    st.animating = true;
    const pts = st.chain.length * 20 + (st.chain.length > 4 ? st.chain.length * 30 : 0);
    st.score += pts; setScore(st.score);
    st.chain.length > 4 ? playMatch() : playScore();
    st.chain.forEach(([r, c]) => { st.grid[r][c] = -1; });
    st.chain = [];
    setTimeout(() => {
      // gravity
      for (let c = 0; c < COLS; c++) {
        let empty = ROWS - 1;
        for (let r = ROWS - 1; r >= 0; r--) {
          if (st.grid[r][c] >= 0) { st.grid[empty][c] = st.grid[r][c]; if (empty !== r) st.grid[r][c] = -1; empty--; }
        }
        for (let r = empty; r >= 0; r--) st.grid[r][c] = Math.floor(Math.random() * CRYSTALS.length);
      }
      st.animating = false;
    }, 200);
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();

    // timer
    const timer = setInterval(() => {
      st.timeLeft--;
      if (st.timeLeft <= 0 && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }
    }, 1000);

    const getCell = (e: MouseEvent): [number, number] | null => {
      const r = rect(); const mx = (e.clientX - r.left) * (W / r.width); const my = (e.clientY - r.top) * (H / r.height) - 40;
      const col = Math.floor(mx / CS); const row = Math.floor(my / CS);
      if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return null;
      return [row, col];
    };

    const onDown = (e: MouseEvent) => {
      if (st.animating) return;
      const cell = getCell(e); if (!cell) return;
      st.dragging = true; st.chain = [cell];
    };
    const onMove = (e: MouseEvent) => {
      if (!st.dragging || st.animating) return;
      const cell = getCell(e); if (!cell) return;
      const [r, c] = cell;
      if (st.chain.some(([cr, cc]) => cr === r && cc === c)) return;
      const last = st.chain[st.chain.length - 1];
      if (Math.abs(last[0] - r) + Math.abs(last[1] - c) !== 1) return;
      if (st.grid[r][c] !== st.grid[st.chain[0][0]][st.chain[0][1]]) return;
      st.chain.push(cell);
    };
    const onUp = () => { st.dragging = false; clearChain(); };
    c.addEventListener("mousedown", onDown); c.addEventListener("mousemove", onMove); c.addEventListener("mouseup", onUp);

    let raf: number;
    const loop = () => {
      ctx.fillStyle = "#16213e"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#fff"; ctx.font = "bold 13px monospace";
      ctx.fillText(`Score: ${st.score}`, 8, 26);
      ctx.fillStyle = st.timeLeft <= 10 ? "#ff5252" : "#fff";
      ctx.fillText(`⏱ ${st.timeLeft}s`, W - 70, 26);

      for (let r = 0; r < ROWS; r++) for (let c2 = 0; c2 < COLS; c2++) {
        const x = c2 * CS, y = r * CS + 40;
        const inChain = st.chain.some(([cr, cc]) => cr === r && cc === c2);
        ctx.fillStyle = inChain ? "rgba(255,215,0,0.2)" : (r + c2) % 2 === 0 ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.01)";
        ctx.fillRect(x, y, CS, CS);
        if (inChain) { ctx.strokeStyle = "#ffd600"; ctx.lineWidth = 2; ctx.strokeRect(x, y, CS, CS); }
        if (st.grid[r][c2] >= 0) { ctx.font = "20px sans-serif"; ctx.fillText(CRYSTALS[st.grid[r][c2]], x + 8, y + 28); }
      }
      // chain line
      if (st.chain.length > 1) {
        ctx.strokeStyle = "rgba(255,215,0,0.5)"; ctx.lineWidth = 3; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(st.chain[0][1] * CS + CS / 2, st.chain[0][0] * CS + 40 + CS / 2);
        st.chain.forEach(([r, c2]) => ctx.lineTo(c2 * CS + CS / 2, r * CS + 40 + CS / 2)); ctx.stroke();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); clearInterval(timer); c.removeEventListener("mousedown", onDown); c.removeEventListener("mousemove", onMove); c.removeEventListener("mouseup", onUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[340px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Drag to chain 3+ same-color crystals! Longer = more points!</p>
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
