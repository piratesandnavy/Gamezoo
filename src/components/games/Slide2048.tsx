import { useState, useRef, useEffect } from "react";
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

// Neon HSL palette tied to brand tokens (cyan → magenta → yellow → white-glow)
function tileStyle(v: number): { bg: string; fg: string; glow: string; border: string } {
  if (v === 0) return { bg: "hsl(220 30% 8%)", fg: "transparent", glow: "transparent", border: "hsl(220 30% 14%)" };
  // map log2 to hue: 2→180 cyan, 4→200, 8→220, 16→260, 32→290 magenta, 64→320, 128→40 yellow, 256→50, 512→55, 1024→58, 2048→60 (white-glow)
  const log = Math.log2(v); // 1..11
  const palette: Array<{h: number; s: number; l: number; glow: number}> = [
    { h: 180, s: 90, l: 55, glow: 0.4 }, // 2
    { h: 200, s: 90, l: 58, glow: 0.45 }, // 4
    { h: 220, s: 90, l: 60, glow: 0.5 }, // 8
    { h: 260, s: 90, l: 62, glow: 0.55 }, // 16
    { h: 290, s: 90, l: 60, glow: 0.6 }, // 32
    { h: 320, s: 90, l: 62, glow: 0.65 }, // 64
    { h: 40, s: 95, l: 60, glow: 0.7 }, // 128
    { h: 50, s: 95, l: 62, glow: 0.75 }, // 256
    { h: 55, s: 100, l: 65, glow: 0.85 }, // 512
    { h: 58, s: 100, l: 70, glow: 0.95 }, // 1024
    { h: 60, s: 100, l: 80, glow: 1 },   // 2048 (white-glow gold)
  ];
  const p = palette[Math.min(palette.length - 1, log - 1)];
  return {
    bg: `linear-gradient(135deg, hsl(${p.h} ${p.s}% ${p.l}%) 0%, hsl(${(p.h + 30) % 360} ${p.s}% ${p.l - 8}%) 100%)`,
    fg: p.l > 65 ? "hsl(220 40% 12%)" : "hsl(0 0% 100%)",
    glow: `hsla(${p.h}, ${p.s}%, ${p.l}%, ${p.glow})`,
    border: `hsl(${p.h} ${p.s}% ${Math.min(80, p.l + 15)}%)`,
  };
}

export default function Slide2048({ onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [grid, setGrid] = useState<Grid>(() => addRandom(addRandom(emptyGrid())));
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => {
    try { return parseInt(localStorage.getItem("slide2048-best") || "0", 10); } catch { return 0; }
  });
  const [highestTile, setHighestTile] = useState(2);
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
    const maxTile = Math.max(...newGrid.flat());
    if (maxTile > highestTile) setHighestTile(maxTile);
    if (newScore > bestScore) {
      setBestScore(newScore);
      try { localStorage.setItem("slide2048-best", String(newScore)); } catch {}
    }
    if (!canMove(newGrid)) {
      playGameOver();
      setGameOver(true);
      if (!savedRef.current) { savedRef.current = true; onGameOver(newScore, Math.floor((Date.now() - startRef.current) / 1000)); }
    }
  };

  const reset = () => {
    setGrid(addRandom(addRandom(emptyGrid())));
    savedRef.current = false; setScore(0); setHighestTile(2); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  // global keyboard listener (more reliable than div tabIndex)
  useEffect(() => {
    if (!started || gameOver) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); handleKey("left"); }
      else if (e.key === "ArrowRight") { e.preventDefault(); handleKey("right"); }
      else if (e.key === "ArrowUp") { e.preventDefault(); handleKey("up"); }
      else if (e.key === "ArrowDown") { e.preventDefault(); handleKey("down"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const touchRef = useRef({ x: 0, y: 0 });
  const onTouchStart = (e: React.TouchEvent) => { touchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const onTouchEnd = (e: React.TouchEvent) => {
    const dx = e.changedTouches[0].clientX - touchRef.current.x;
    const dy = e.changedTouches[0].clientY - touchRef.current.y;
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) handleKey(dx > 0 ? "right" : "left");
    else handleKey(dy > 0 ? "down" : "up");
  };

  if (!started) {
    return (
      <div className="flex flex-col items-center gap-4 py-6">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-center space-y-3">
          <div className="text-6xl">🔢</div>
          <p className="font-display text-3xl text-neon-yellow">SLIDE 2048</p>
          <p className="text-muted-foreground text-sm max-w-xs">Slide tiles to merge equal numbers. Reach 2048!</p>
          <button onClick={() => setStarted(true)} className="px-6 py-2 bg-neon-yellow text-background rounded-lg font-display tracking-wider hover:opacity-90">START</button>
          <p className="text-xs text-muted-foreground/70">Arrow keys or swipe</p>
        </motion.div>
      </div>
    );
  }

  const cellSize = 64;
  const gap = 6;

  return (
    <div className="flex flex-col items-center gap-3 w-full" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} style={{ outline: "none", touchAction: "none" }}>
      {/* Header strip — game-over-experience styled card with 3px gradient border */}
      <div className="w-full max-w-md rounded-xl p-[3px] bg-gradient-to-r from-neon-cyan via-neon-magenta to-neon-yellow">
        <div className="rounded-[10px] bg-card flex items-center justify-between px-4 py-2.5">
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground font-display tracking-wider">SCORE</span>
            <span className="font-display text-lg text-neon-yellow leading-none">{score}</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-[10px] text-muted-foreground font-display tracking-wider">BEST</span>
            <span className="font-display text-lg text-neon-cyan leading-none">{bestScore}</span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[10px] text-muted-foreground font-display tracking-wider">PEAK</span>
            <span className="font-display text-lg text-neon-magenta leading-none">{highestTile}</span>
          </div>
          <button onClick={reset} className="ml-2 px-3 py-1.5 rounded-md bg-muted text-foreground text-xs font-display hover:bg-muted/70 transition-colors" aria-label="Restart">↻</button>
        </div>
      </div>

      {/* Board card */}
      <div className="rounded-xl p-[2px] bg-gradient-to-br from-neon-cyan/40 via-neon-magenta/30 to-neon-yellow/40">
        <div
          className="rounded-[10px] p-3 bg-card relative"
          style={{ display: "grid", gridTemplateColumns: `repeat(${SIZE}, ${cellSize}px)`, gap }}
        >
          {grid.flat().map((v, i) => {
            const s = tileStyle(v);
            const fontSize = v >= 1024 ? 18 : v >= 128 ? 22 : 26;
            return (
              <motion.div
                key={`${i}-${v}`}
                initial={{ scale: v > 0 ? 0.5 : 1, opacity: v > 0 ? 0 : 1 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.15, type: "spring", damping: 14 }}
                style={{
                  width: cellSize,
                  height: cellSize,
                  background: s.bg,
                  color: s.fg,
                  border: `1.5px solid ${s.border}`,
                  borderRadius: 8,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 800,
                  fontSize,
                  boxShadow: v > 0 ? `0 0 ${Math.min(24, Math.log2(v) * 4)}px ${s.glow}, inset 0 1px 0 rgba(255,255,255,0.2)` : "none",
                  textShadow: v >= 512 ? "0 0 8px rgba(255,255,255,0.6)" : "none",
                  transition: "background 0.2s, box-shadow 0.2s",
                }}
              >
                {v > 0 ? v : ""}
              </motion.div>
            );
          })}
        </div>
      </div>

      <p className="text-muted-foreground text-xs font-display tracking-wider">ARROWS · SWIPE</p>

      {gameOver && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-xl text-destructive">GAME OVER</p>
          <p className="text-sm text-muted-foreground">Final: <span className="text-neon-yellow font-display">{score}</span></p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display tracking-wider">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
