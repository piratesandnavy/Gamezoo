import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";

const GRID_SIZE = 12;
const COLORS = [
  { name: "Cyan", class: "bg-primary", hex: "hsl(185 100% 50%)" },
  { name: "Magenta", class: "bg-secondary", hex: "hsl(320 100% 60%)" },
  { name: "Purple", class: "bg-accent", hex: "hsl(270 100% 65%)" },
  { name: "Yellow", class: "bg-neon-yellow", hex: "hsl(50 100% 55%)" },
  { name: "Green", class: "bg-neon-green", hex: "hsl(150 100% 45%)" },
  { name: "White", class: "bg-foreground", hex: "hsl(210 40% 96%)" },
  { name: "Dark", class: "bg-muted-foreground", hex: "hsl(215 16% 47%)" },
  { name: "Erase", class: "bg-transparent", hex: "" },
];

type Cell = string | null;

export default function BlockBuilderGame({ gameId, onGameOver }: GameComponentProps) {
  const [started, setStarted] = useState(false);
  const [grid, setGrid] = useState<Cell[][]>(
    Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null))
  );
  const [selectedColor, setSelectedColor] = useState(0);
  const [isDrawing, setIsDrawing] = useState(false);
  const [blockCount, setBlockCount] = useState(0);

  const paint = useCallback((x: number, y: number) => {
    setGrid(prev => {
      const newGrid = prev.map(r => [...r]);
      const color = COLORS[selectedColor].name === "Erase" ? null : COLORS[selectedColor].class;
      if (newGrid[y][x] !== color) {
        if (color && !newGrid[y][x]) setBlockCount(c => c + 1);
        if (!color && newGrid[y][x]) setBlockCount(c => c - 1);
        newGrid[y][x] = color;
      }
      return newGrid;
    });
  }, [selectedColor]);

  const clearAll = () => {
    setGrid(Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null)));
    setBlockCount(0);
  };

  const fillRandom = () => {
    const newGrid = Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () =>
        Math.random() < 0.4 ? COLORS[Math.floor(Math.random() * (COLORS.length - 1))].class : null
      )
    );
    setGrid(newGrid);
    setBlockCount(newGrid.flat().filter(Boolean).length);
  };

  // Preset templates
  const templates = [
    {
      name: "🏠 House",
      draw: () => {
        const g: Cell[][] = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
        // Roof
        for (let i = 3; i <= 8; i++) g[2][i] = "bg-secondary";
        for (let i = 4; i <= 7; i++) g[1][i] = "bg-secondary";
        g[0][5] = "bg-secondary"; g[0][6] = "bg-secondary";
        // Walls
        for (let y = 3; y <= 8; y++) { g[y][3] = "bg-primary"; g[y][8] = "bg-primary"; }
        for (let x = 3; x <= 8; x++) g[8][x] = "bg-primary";
        // Door
        g[6][5] = "bg-neon-yellow"; g[7][5] = "bg-neon-yellow"; g[6][6] = "bg-neon-yellow"; g[7][6] = "bg-neon-yellow";
        // Window
        g[4][4] = "bg-accent"; g[4][7] = "bg-accent";
        setGrid(g);
        setBlockCount(g.flat().filter(Boolean).length);
      },
    },
    {
      name: "❤️ Heart",
      draw: () => {
        const g: Cell[][] = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
        const heart = [
          [0,0,1,1,0,0,1,1,0,0,0,0],
          [0,1,1,1,1,1,1,1,1,0,0,0],
          [0,1,1,1,1,1,1,1,1,0,0,0],
          [0,0,1,1,1,1,1,1,0,0,0,0],
          [0,0,0,1,1,1,1,0,0,0,0,0],
          [0,0,0,0,1,1,0,0,0,0,0,0],
        ];
        heart.forEach((row, y) => row.forEach((v, x) => { if (v) g[y + 2][x + 1] = "bg-secondary"; }));
        setGrid(g);
        setBlockCount(g.flat().filter(Boolean).length);
      },
    },
  ];

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🧱</p>
        <p className="font-display text-4xl text-foreground">BLOCK BUILDER</p>
        <p className="text-sm text-muted-foreground">Create pixel art with colorful blocks. Use templates or go freestyle!</p>
        <button onClick={() => setStarted(true)} className="rounded-lg bg-neon-green px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">
          START BUILDING
        </button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Earn points for blocks placed, 💎 gems for creative builds, and streak bonuses. Share your art with the community!</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* HUD */}
      <div className="flex items-center justify-between rounded-lg bg-muted/50 border border-neon-green/30 px-4 py-2 text-sm">
        <span className="font-display text-neon-green">🧱 BUILDER</span>
        <span className="text-muted-foreground">{blockCount} blocks</span>
      </div>

      {/* Color palette */}
      <div className="flex items-center gap-2 flex-wrap">
        {COLORS.map((c, i) => (
          <button
            key={c.name}
            onClick={() => setSelectedColor(i)}
            className={`h-7 w-7 rounded-md border-2 transition-all ${c.class || "bg-muted/20"} ${
              selectedColor === i ? "border-foreground scale-110 ring-1 ring-foreground/50" : "border-transparent"
            }`}
            title={c.name}
          />
        ))}
      </div>

      {/* Grid */}
      <div
        className="grid gap-px mx-auto rounded-lg overflow-hidden bg-border/30"
        style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`, maxWidth: 360 }}
        onMouseLeave={() => setIsDrawing(false)}
      >
        {grid.map((row, y) =>
          row.map((cell, x) => (
            <div
              key={`${x}-${y}`}
              className={`aspect-square cursor-crosshair transition-colors ${cell || "bg-muted/10 hover:bg-muted/30"}`}
              onMouseDown={() => { setIsDrawing(true); paint(x, y); }}
              onMouseEnter={() => { if (isDrawing) paint(x, y); }}
              onMouseUp={() => setIsDrawing(false)}
              onTouchStart={(e) => { e.preventDefault(); paint(x, y); }}
            />
          ))
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-wrap">
        {templates.map(t => (
          <button key={t.name} onClick={t.draw} className="rounded-lg bg-muted px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80">
            {t.name}
          </button>
        ))}
        <button onClick={fillRandom} className="rounded-lg bg-muted px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80">
          🎲 Random
        </button>
        <button onClick={clearAll} className="rounded-lg bg-destructive/20 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/30 ml-auto">
          🗑️ Clear
        </button>
      </div>
    </div>
  );
}
