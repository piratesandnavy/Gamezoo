import { useState, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playMove, playScore, playGameOver } from "@/lib/game-sounds";

const SIZE = 4;
type Grid = number[][];

function emptyGrid(): Grid {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function addRandom(grid: Grid): Grid {
  const g = grid.map(r => [...r]);
  const empty: [number, number][] = [];
  g.forEach((row, r) => row.forEach((v, c) => { if (v === 0) empty.push([r, c]); }));
  if (empty.length === 0) return g;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  g[r][c] = Math.random() < 0.9 ? 2 : 4;
  return g;
}

function slideRow(row: number[]): { newRow: number[]; pts: number } {
  const filtered = row.filter(v => v !== 0);
  const merged: number[] = [];
  let pts = 0;
  let i = 0;
  while (i < filtered.length) {
    if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
      merged.push(filtered[i] * 2); pts += filtered[i] * 2; i += 2;
    } else { merged.push(filtered[i]); i++; }
  }
  while (merged.length < SIZE) merged.push(0);
  return { newRow: merged, pts };
}

function move(grid: Grid, dir: "left" | "right" | "up" | "down"): { grid: Grid; pts: number; moved: boolean } {
  let g = grid.map(r => [...r]);
  let totalPts = 0;
  let moved = false;

  if (dir === "left" || dir === "right") {
    for (let r = 0; r < SIZE; r++) {
      let row = g[r];
      if (dir === "right") row = [...row].reverse();
      const { newRow, pts } = slideRow(row);
      totalPts += pts;
      if (dir === "right") newRow.reverse();
      if (newRow.some((v, i) => v !== g[r][i])) moved = true;
      g[r] = newRow;
    }
  } else {
    for (let c = 0; c < SIZE; c++) {
      let col = g.map(r => r[c]);
      if (dir === "down") col.reverse();
      const { newRow, pts } = slideRow(col);
      totalPts += pts;
      if (dir === "down") newRow.reverse();
      if (newRow.some((v, i) => v !== g[i][c])) moved = true;
      newRow.forEach((v, i) => { g[i][c] = v; });
    }
  }
  return { grid: g, pts: totalPts, moved };
}

function canMove(grid: Grid): boolean {
  for (const dir of ["left", "right", "up", "down"] as const) {
    const { moved } = move(grid, dir);
    if (moved) return true;
  }
  return false;
}

const TILE_COLORS: Record<number, { bg: string; fg: string }> = {
  0: { bg: "rgba(255,255,255,0.05)", fg: "#666" },
  2: { bg: "#eee4da", fg: "#776e65" }, 4: { bg: "#ede0c8", fg: "#776e65" },
  8: { bg: "#f2b179", fg: "#fff" }, 16: { bg: "#f59563", fg: "#fff" },
  32: { bg: "#f67c5f", fg: "#fff" }, 64: { bg: "#f65e3b", fg: "#fff" },
  128: { bg: "#edcf72", fg: "#fff" }, 256: { bg: "#edcc61", fg: "#fff" },
  512: { bg: "#edc850", fg: "#fff" }, 1024: { bg: "#edc53f", fg: "#fff" },
  2048: { bg: "#edc22e", fg: "#fff" },
};

export default function Slide2048({ onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [grid, setGrid] = useState<Grid>(() => addRandom(addRandom(emptyGrid())));
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [started, setStarted] = useState(false);

  const handleKey = (dir: "left" | "right" | "up" | "down") => {
    if (gameOver) return;
    const result = move(grid, dir);
    if (!result.moved) return;
    const newGrid = addRandom(result.grid);
    const newScore = score + result.pts;
    if (result.pts > 0) playScore(); else playMove();
    setGrid(newGrid); setScore(newScore);
    if (!canMove(newGrid)) {
      playGameOver();
      setGameOver(true);
      if (!savedRef.current) { savedRef.current = true; onGameOver(newScore, Math.floor((Date.now() - startRef.current) / 1000)); }
    }
  };

  const reset = () => {
    setGrid(addRandom(addRandom(emptyGrid())));
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  // swipe detection
  const touchRef = useRef({ x: 0, y: 0 });
  const onTouchStart = (e: React.TouchEvent) => { touchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e: React.TouchEvent) => {
    const dx = e.changedTouches[0].clientX - touchRef.current.x;
    const dy = e.changedTouches[0].clientY - touchRef.current.y;
    if (Math.abs(dx) > Math.abs(dy)) handleKey(dx > 0 ? "right" : "left");
    else handleKey(dy > 0 ? "down" : "up");
  };

  // keyboard
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") handleKey("left");
    if (e.key === "ArrowRight") handleKey("right");
    if (e.key === "ArrowUp") handleKey("up");
    if (e.key === "ArrowDown") handleKey("down");
  };

  const CS = 70;

  if (!started) {
    return (
      <div className="flex flex-col items-center gap-3">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Slide tiles to merge! Reach 2048! Arrow keys or swipe.</p>
          <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">START</button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3" tabIndex={0} onKeyDown={onKeyDown} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ outline: "none" }}>
      <div className="text-foreground font-display text-lg">Score: {score}</div>
      <div className="rounded-lg p-2 bg-muted/30 border border-border" style={{ display: "grid", gridTemplateColumns: `repeat(${SIZE}, ${CS}px)`, gap: 6 }}>
        {grid.flat().map((v, i) => {
          const colors = TILE_COLORS[v] || TILE_COLORS[2048];
          return (
            <motion.div key={i} initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={{ duration: 0.1 }}
              style={{ width: CS, height: CS, backgroundColor: colors.bg, color: colors.fg, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 6, fontWeight: "bold", fontSize: v >= 1024 ? 16 : v >= 128 ? 20 : 24 }}>
              {v > 0 ? v : ""}
            </motion.div>
          );
        })}
      </div>
      <p className="text-muted-foreground text-xs">Arrow keys to slide</p>
      {gameOver && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-lg text-foreground">Game Over!</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
