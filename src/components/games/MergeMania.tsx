import { useState, useRef } from "react";
import { motion } from "framer-motion";
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { playMove, playScore, playGameOver } from "@/lib/game-sounds";

const SIZE = 5;
const SHAPES = ["●", "▲", "■", "◆", "★"];
const SHAPE_COLORS = ["#f44336", "#4caf50", "#2196f3", "#ff9800", "#9c27b0"];
type Grid = number[][];

function emptyGrid(): Grid { return Array.from({ length: SIZE }, () => Array(SIZE).fill(0)); }

function addTwo(g: Grid): Grid {
  const ng = g.map(r => [...r]);
  const empty: [number, number][] = [];
  ng.forEach((row, r) => row.forEach((v, c) => { if (v === 0) empty.push([r, c]); }));
  if (empty.length < 2) return ng;
  for (let i = 0; i < 2; i++) {
    const idx = Math.floor(Math.random() * empty.length);
    const [r, c] = empty.splice(idx, 1)[0];
    ng[r][c] = 1 + Math.floor(Math.random() * 3); // shape index 1-3
  }
  return ng;
}

function slideRow(row: number[]): { newRow: number[]; pts: number } {
  const f = row.filter(v => v !== 0); const merged: number[] = []; let pts = 0; let i = 0;
  while (i < f.length) {
    if (i + 1 < f.length && f[i] === f[i + 1]) {
      const next = Math.min(f[i] + 1, SHAPES.length);
      merged.push(next); pts += next * 15; i += 2;
    } else { merged.push(f[i]); i++; }
  }
  while (merged.length < SIZE) merged.push(0);
  return { newRow: merged, pts };
}

function move(grid: Grid, dir: "left" | "right" | "up" | "down"): { grid: Grid; pts: number; moved: boolean } {
  let g = grid.map(r => [...r]); let tp = 0; let moved = false;
  if (dir === "left" || dir === "right") {
    for (let r = 0; r < SIZE; r++) {
      let row = g[r]; if (dir === "right") row = [...row].reverse();
      const { newRow, pts } = slideRow(row); tp += pts;
      if (dir === "right") newRow.reverse();
      if (newRow.some((v, i) => v !== g[r][i])) moved = true;
      g[r] = newRow;
    }
  } else {
    for (let c = 0; c < SIZE; c++) {
      let col = g.map(r => r[c]); if (dir === "down") col.reverse();
      const { newRow, pts } = slideRow(col); tp += pts;
      if (dir === "down") newRow.reverse();
      if (newRow.some((v, i) => v !== g[i][c])) moved = true;
      newRow.forEach((v, i) => { g[i][c] = v; });
    }
  }
  return { grid: g, pts: tp, moved };
}

function canMove(grid: Grid): boolean {
  for (const d of ["left", "right", "up", "down"] as const) { if (move(grid, d).moved) return true; } return false;
}

export default function MergeMania({ onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [grid, setGrid] = useState<Grid>(() => addTwo(emptyGrid()));
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [started, setStarted] = useState(false);

  const handleKey = (dir: "left" | "right" | "up" | "down") => {
    if (gameOver) return;
    const result = move(grid, dir);
    if (!result.moved) return;
    const ng = addTwo(result.grid); const ns = score + result.pts;
    if (result.pts > 0) playScore(); else playMove();
    setGrid(ng); setScore(ns);
    if (!canMove(ng)) {
      playGameOver(); setGameOver(true);
      if (!savedRef.current) { savedRef.current = true; onGameOver(ns, Math.floor((Date.now() - startRef.current) / 1000)); }
    }
  };

  const reset = () => {
    setGrid(addTwo(emptyGrid()));
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") handleKey("left"); if (e.key === "ArrowRight") handleKey("right");
    if (e.key === "ArrowUp") handleKey("up"); if (e.key === "ArrowDown") handleKey("down");
  };

  const CS = 60;

  if (!started) return (
    <div className="flex flex-col items-center gap-3">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
        <p className="text-muted-foreground text-sm">Slide shapes to merge them into higher forms! ● → ▲ → ■ → ◆ → ★</p>
        <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">START</button>
      </motion.div>
    </div>
  );

  const ArrowBtn = ({ dir, children }: { dir: "left" | "right" | "up" | "down"; children: React.ReactNode }) => (
    <button
      onClick={() => handleKey(dir)}
      className="p-1.5 rounded-md bg-muted/40 border border-border/40 text-muted-foreground active:bg-primary/20 active:text-primary transition-colors touch-manipulation"
      aria-label={`Move ${dir}`}
    >
      {children}
    </button>
  );

  const iconSize = 18;

  return (
    <div className="flex flex-col items-center gap-3" tabIndex={0} onKeyDown={onKeyDown} style={{ outline: "none" }}>
      <div className="text-foreground font-display text-lg">Score: {score}</div>
      <div className="rounded-lg p-2 bg-muted/30 border border-border" style={{ display: "grid", gridTemplateColumns: `repeat(${SIZE}, ${CS}px)`, gap: 5 }}>
        {grid.flat().map((v, i) => (
          <motion.div key={i} initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={{ duration: 0.1 }}
            style={{ width: CS, height: CS, backgroundColor: v > 0 ? SHAPE_COLORS[v - 1] + "22" : "rgba(255,255,255,0.03)", color: v > 0 ? SHAPE_COLORS[v - 1] : "#444", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 6, fontSize: 26, border: v > 0 ? `2px solid ${SHAPE_COLORS[v - 1]}44` : "1px solid rgba(255,255,255,0.05)" }}>
            {v > 0 ? SHAPES[v - 1] : ""}
          </motion.div>
        ))}
      </div>
      {/* Mobile: arrows + label in one row; Desktop: just label */}
      {!gameOver && (
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5 sm:hidden">
            <ArrowBtn dir="up"><ChevronUp size={iconSize} /></ArrowBtn>
            <ArrowBtn dir="left"><ChevronLeft size={iconSize} /></ArrowBtn>
          </div>
          <p className="text-muted-foreground text-xs"><span className="hidden sm:inline">Arrow keys to slide</span><span className="sm:hidden">Tap arrows to slide</span></p>
          <div className="flex gap-1.5 sm:hidden">
            <ArrowBtn dir="down"><ChevronDown size={iconSize} /></ArrowBtn>
            <ArrowBtn dir="right"><ChevronRight size={iconSize} /></ArrowBtn>
          </div>
        </div>
      )}
      {gameOver && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-lg text-foreground">Game Over!</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
