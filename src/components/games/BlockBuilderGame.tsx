import { useState, useCallback, useRef } from "react";
import { Share2, Undo2, Redo2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver } from "@/lib/game-sounds";

const GRID_SIZE = 12;
const UNDO_REDO_COST = 100;
const MAX_HISTORY = 50;

const COLORS = [
  { name: "Cyan", class: "bg-primary", hex: "#00e5ff" },
  { name: "Magenta", class: "bg-secondary", hex: "#ff3d9a" },
  { name: "Purple", class: "bg-accent", hex: "#a855f7" },
  { name: "Yellow", class: "bg-neon-yellow", hex: "#eab308" },
  { name: "Green", class: "bg-neon-green", hex: "#22c55e" },
  { name: "White", class: "bg-foreground", hex: "#e2e8f0" },
  { name: "Dark", class: "bg-muted-foreground", hex: "#64748b" },
  { name: "Erase", class: "bg-transparent", hex: "" },
];

const COLOR_TO_HEX: Record<string, string> = {};
COLORS.forEach(c => { if (c.class && c.class !== "bg-transparent") COLOR_TO_HEX[c.class] = c.hex; });

type Cell = string | null;

const emptyGrid = (): Cell[][] => Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
const cloneGrid = (g: Cell[][]): Cell[][] => g.map(r => [...r]);

const applyTemplate = (
  setter: (g: Cell[][]) => void,
  counter: (n: number) => void,
  pushHistory: (g: Cell[][]) => void,
  currentGrid: Cell[][],
  drawFn: (g: Cell[][]) => void
) => {
  pushHistory(currentGrid);
  const g = emptyGrid();
  drawFn(g);
  setter(g);
  counter(g.flat().filter(Boolean).length);
};

// Template drawing functions
const drawHouse = (g: Cell[][]) => {
  for (let i = 3; i <= 8; i++) g[2][i] = "bg-secondary";
  for (let i = 4; i <= 7; i++) g[1][i] = "bg-secondary";
  g[0][5] = "bg-secondary"; g[0][6] = "bg-secondary";
  for (let y = 3; y <= 8; y++) { g[y][3] = "bg-primary"; g[y][8] = "bg-primary"; }
  for (let x = 3; x <= 8; x++) g[8][x] = "bg-primary";
  g[6][5] = "bg-neon-yellow"; g[7][5] = "bg-neon-yellow"; g[6][6] = "bg-neon-yellow"; g[7][6] = "bg-neon-yellow";
  g[4][4] = "bg-accent"; g[4][7] = "bg-accent";
};

const drawHeart = (g: Cell[][]) => {
  const h = [
    [0,0,1,1,0,0,1,1,0,0,0,0],
    [0,1,1,1,1,1,1,1,1,0,0,0],
    [0,1,1,1,1,1,1,1,1,0,0,0],
    [0,0,1,1,1,1,1,1,0,0,0,0],
    [0,0,0,1,1,1,1,0,0,0,0,0],
    [0,0,0,0,1,1,0,0,0,0,0,0],
  ];
  h.forEach((row, y) => row.forEach((v, x) => { if (v) g[y + 2][x + 1] = "bg-secondary"; }));
};

const drawStar = (g: Cell[][]) => {
  const pts = [[5,0],[6,0],[4,1],[5,1],[6,1],[7,1],[3,2],[4,2],[5,2],[6,2],[7,2],[8,2],
    [2,3],[3,3],[4,3],[5,3],[6,3],[7,3],[8,3],[9,3],
    [3,4],[4,4],[5,4],[6,4],[7,4],[8,4],
    [4,5],[5,5],[6,5],[7,5],
    [3,6],[4,6],[5,6],[6,6],[7,6],[8,6],
    [2,7],[3,7],[8,7],[9,7],
    [1,8],[2,8],[9,8],[10,8]];
  pts.forEach(([x, y]) => { if (y < 12 && x < 12) g[y + 1][x] = "bg-neon-yellow"; });
};

const drawTree = (g: Cell[][]) => {
  for (let y = 8; y <= 11; y++) { g[y][5] = "bg-muted-foreground"; g[y][6] = "bg-muted-foreground"; }
  for (let x = 3; x <= 8; x++) g[7][x] = "bg-neon-green";
  for (let x = 3; x <= 8; x++) g[6][x] = "bg-neon-green";
  for (let x = 4; x <= 7; x++) g[5][x] = "bg-neon-green";
  for (let x = 4; x <= 7; x++) g[4][x] = "bg-neon-green";
  for (let x = 5; x <= 6; x++) g[3][x] = "bg-neon-green";
  g[2][5] = "bg-neon-green"; g[2][6] = "bg-neon-green";
};

const drawSmiley = (g: Cell[][]) => {
  for (let x = 3; x <= 8; x++) { g[1][x] = "bg-neon-yellow"; g[9][x] = "bg-neon-yellow"; }
  for (let y = 2; y <= 8; y++) { g[y][2] = "bg-neon-yellow"; g[y][9] = "bg-neon-yellow"; }
  for (let y = 2; y <= 8; y++) for (let x = 3; x <= 8; x++) g[y][x] = "bg-neon-yellow";
  g[4][4] = "bg-muted-foreground"; g[4][7] = "bg-muted-foreground";
  g[7][4] = "bg-muted-foreground"; g[7][7] = "bg-muted-foreground";
  for (let x = 5; x <= 6; x++) g[7][x] = "bg-muted-foreground";
};

const drawRocket = (g: Cell[][]) => {
  g[0][5] = "bg-secondary"; g[0][6] = "bg-secondary";
  g[1][5] = "bg-foreground"; g[1][6] = "bg-foreground";
  for (let y = 2; y <= 7; y++) { g[y][5] = "bg-foreground"; g[y][6] = "bg-foreground"; }
  g[3][4] = "bg-primary"; g[3][7] = "bg-primary";
  g[4][4] = "bg-primary"; g[4][7] = "bg-primary";
  g[3][5] = "bg-primary"; g[3][6] = "bg-primary";
  g[6][4] = "bg-secondary"; g[6][7] = "bg-secondary";
  g[7][4] = "bg-secondary"; g[7][7] = "bg-secondary";
  g[8][5] = "bg-neon-yellow"; g[8][6] = "bg-neon-yellow";
  g[9][5] = "bg-secondary"; g[9][6] = "bg-secondary";
  g[10][5] = "bg-neon-yellow";
};

const drawSword = (g: Cell[][]) => {
  g[0][6] = "bg-foreground"; g[1][6] = "bg-foreground"; g[2][6] = "bg-foreground";
  g[3][6] = "bg-foreground"; g[4][6] = "bg-foreground"; g[5][6] = "bg-foreground";
  g[6][6] = "bg-foreground"; g[7][6] = "bg-foreground";
  g[7][4] = "bg-neon-yellow"; g[7][5] = "bg-neon-yellow"; g[7][7] = "bg-neon-yellow"; g[7][8] = "bg-neon-yellow";
  g[8][6] = "bg-muted-foreground"; g[9][6] = "bg-muted-foreground"; g[10][6] = "bg-muted-foreground";
  g[11][6] = "bg-secondary";
};

const drawCrown = (g: Cell[][]) => {
  for (let x = 2; x <= 9; x++) g[8][x] = "bg-neon-yellow";
  for (let x = 2; x <= 9; x++) g[7][x] = "bg-neon-yellow";
  g[4][2] = "bg-neon-yellow"; g[5][2] = "bg-neon-yellow"; g[6][2] = "bg-neon-yellow";
  g[4][9] = "bg-neon-yellow"; g[5][9] = "bg-neon-yellow"; g[6][9] = "bg-neon-yellow";
  g[3][5] = "bg-neon-yellow"; g[3][6] = "bg-neon-yellow";
  g[4][5] = "bg-neon-yellow"; g[4][6] = "bg-neon-yellow";
  g[5][3] = "bg-neon-yellow"; g[5][4] = "bg-neon-yellow"; g[5][7] = "bg-neon-yellow"; g[5][8] = "bg-neon-yellow";
  g[6][3] = "bg-neon-yellow"; g[6][4] = "bg-neon-yellow"; g[6][5] = "bg-neon-yellow"; g[6][6] = "bg-neon-yellow"; g[6][7] = "bg-neon-yellow"; g[6][8] = "bg-neon-yellow";
  g[7][4] = "bg-secondary"; g[7][7] = "bg-accent";
};

const drawAlien = (g: Cell[][]) => {
  for (let x = 4; x <= 7; x++) g[1][x] = "bg-neon-green";
  for (let x = 3; x <= 8; x++) g[2][x] = "bg-neon-green";
  for (let x = 3; x <= 8; x++) g[3][x] = "bg-neon-green";
  for (let x = 3; x <= 8; x++) g[4][x] = "bg-neon-green";
  for (let x = 4; x <= 7; x++) g[5][x] = "bg-neon-green";
  g[3][4] = "bg-foreground"; g[3][7] = "bg-foreground";
  g[0][4] = "bg-primary"; g[0][7] = "bg-primary";
  for (let x = 5; x <= 6; x++) { g[6][x] = "bg-neon-green"; g[7][x] = "bg-neon-green"; }
  g[6][4] = "bg-neon-green"; g[6][7] = "bg-neon-green";
  g[7][3] = "bg-neon-green"; g[7][8] = "bg-neon-green";
  g[8][5] = "bg-neon-green"; g[8][6] = "bg-neon-green";
  g[9][4] = "bg-neon-green"; g[9][7] = "bg-neon-green";
};

export default function BlockBuilderGame({ gameId, onGameOver }: GameComponentProps) {
  const { user, refreshProfile, isAuthenticated } = useAuth();
  const [started, setStarted] = useState(false);
  const [grid, setGrid] = useState<Cell[][]>(emptyGrid());
  const [selectedColor, setSelectedColor] = useState(0);
  const [isDrawing, setIsDrawing] = useState(false);
  const [blockCount, setBlockCount] = useState(0);

  // Undo/Redo history
  const undoStack = useRef<Cell[][][]>([]);
  const redoStack = useRef<Cell[][][]>([]);
  const drawingSnapshotTaken = useRef(false);

  const pushUndo = useCallback((snapshot: Cell[][]) => {
    undoStack.current = [...undoStack.current.slice(-(MAX_HISTORY - 1)), cloneGrid(snapshot)];
    redoStack.current = [];
  }, []);

  const spendGems = async (): Promise<boolean> => {
    if (!isAuthenticated || !user) {
      toast.error("Log in to use undo/redo");
      return false;
    }
    if (user.gems < UNDO_REDO_COST) {
      toast.error(`Not enough gems! Need ${UNDO_REDO_COST} 💎`);
      return false;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ gems: user.gems - UNDO_REDO_COST })
      .eq("user_id", user.id);
    if (error) {
      toast.error("Failed to spend gems");
      return false;
    }
    await refreshProfile();
    return true;
  };

  const handleUndo = async () => {
    if (undoStack.current.length === 0) return;
    if (!(await spendGems())) return;
    const prev = undoStack.current.pop()!;
    redoStack.current.push(cloneGrid(grid));
    setGrid(prev);
    setBlockCount(prev.flat().filter(Boolean).length);
    toast.success(`Undo! −${UNDO_REDO_COST} 💎`);
  };

  const handleRedo = async () => {
    if (redoStack.current.length === 0) return;
    if (!(await spendGems())) return;
    const next = redoStack.current.pop()!;
    undoStack.current.push(cloneGrid(grid));
    setGrid(next);
    setBlockCount(next.flat().filter(Boolean).length);
    toast.success(`Redo! −${UNDO_REDO_COST} 💎`);
  };

  const paint = useCallback((x: number, y: number) => {
    setGrid(prev => {
      const newGrid = prev.map(r => [...r]);
      const color = COLORS[selectedColor].name === "Erase" ? null : COLORS[selectedColor].class;
      if (newGrid[y][x] !== color) {
        // Save snapshot once per stroke
        if (!drawingSnapshotTaken.current) {
          pushUndo(prev);
          drawingSnapshotTaken.current = true;
        }
        if (color && !newGrid[y][x]) setBlockCount(c => c + 1);
        if (!color && newGrid[y][x]) setBlockCount(c => c - 1);
        newGrid[y][x] = color;
      }
      return newGrid;
    });
  }, [selectedColor, pushUndo]);

  const clearAll = () => {
    pushUndo(grid);
    setGrid(emptyGrid());
    setBlockCount(0);
  };

  const fillRandom = () => {
    pushUndo(grid);
    const newGrid = Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () =>
        Math.random() < 0.4 ? COLORS[Math.floor(Math.random() * (COLORS.length - 1))].class : null
      )
    );
    setGrid(newGrid);
    setBlockCount(newGrid.flat().filter(Boolean).length);
  };

  const shareCanvas = async () => {
    const cellSize = 32;
    const canvas = document.createElement("canvas");
    canvas.width = GRID_SIZE * cellSize;
    canvas.height = GRID_SIZE * cellSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    grid.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (cell) {
          ctx.fillStyle = COLOR_TO_HEX[cell] || "#64748b";
          ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
        }
      });
    });

    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath(); ctx.moveTo(i * cellSize, 0); ctx.lineTo(i * cellSize, canvas.height); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * cellSize); ctx.lineTo(canvas.width, i * cellSize); ctx.stroke();
    }

    try {
      const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, "image/png"));
      if (!blob) throw new Error("Failed to create image");
      if (navigator.share && navigator.canShare?.({ files: [new File([blob], "block-art.png", { type: "image/png" })] })) {
        await navigator.share({
          title: "My Block Builder Art",
          text: "Check out my pixel art from Block Builder! 🧱",
          files: [new File([blob], "block-art.png", { type: "image/png" })],
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = "block-art.png"; a.click();
        URL.revokeObjectURL(url);
        toast.success("Image downloaded!");
      }
    } catch (e: any) {
      if (e.name !== "AbortError") toast.error("Share failed");
    }
  };

  const setTemplate = (drawFn: (g: Cell[][]) => void) =>
    applyTemplate(setGrid, setBlockCount, pushUndo, grid, drawFn);

  const templates = [
    { name: "🎲 Random", action: fillRandom },
    { name: "🏠 House", action: () => setTemplate(drawHouse) },
    { name: "❤️ Heart", action: () => setTemplate(drawHeart) },
    { name: "⭐ Star", action: () => setTemplate(drawStar) },
    { name: "🌳 Tree", action: () => setTemplate(drawTree) },
    { name: "😊 Smiley", action: () => setTemplate(drawSmiley) },
    { name: "🚀 Rocket", action: () => setTemplate(drawRocket) },
    { name: "⚔️ Sword", action: () => setTemplate(drawSword) },
    { name: "👑 Crown", action: () => setTemplate(drawCrown) },
    { name: "👾 Alien", action: () => setTemplate(drawAlien) },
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
        <div className="flex items-center gap-3">
          <span className="text-muted-foreground">{blockCount} blocks</span>
          {isAuthenticated && (
            <span className="text-xs text-accent font-display">{user?.gems ?? 0} 💎</span>
          )}
        </div>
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
        onMouseLeave={() => { setIsDrawing(false); drawingSnapshotTaken.current = false; }}
      >
        {grid.map((row, y) =>
          row.map((cell, x) => (
            <div
              key={`${x}-${y}`}
              className={`aspect-square cursor-crosshair transition-colors ${cell || "bg-muted/10 hover:bg-muted/30"}`}
              onMouseDown={() => { setIsDrawing(true); drawingSnapshotTaken.current = false; paint(x, y); }}
              onMouseEnter={() => { if (isDrawing) paint(x, y); }}
              onMouseUp={() => { setIsDrawing(false); drawingSnapshotTaken.current = false; }}
              onTouchStart={(e) => { e.preventDefault(); drawingSnapshotTaken.current = false; paint(x, y); }}
            />
          ))
        )}
      </div>

      {/* Templates */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {templates.map(t => (
          <button key={t.name} onClick={t.action} className="rounded-lg bg-muted px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted/80">
            {t.name}
          </button>
        ))}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button onClick={shareCanvas} className="rounded-lg bg-primary/20 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/30 flex items-center gap-1.5">
          <Share2 size={14} /> Share
        </button>

        {/* Undo / Redo */}
        <button
          onClick={handleUndo}
          disabled={undoStack.current.length === 0}
          className="rounded-lg bg-accent/20 px-2.5 py-1.5 text-xs font-medium text-accent hover:bg-accent/30 flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed"
          title={`Undo (${UNDO_REDO_COST} 💎)`}
        >
          <Undo2 size={14} /> <span className="hidden sm:inline">Undo</span> <span className="text-[10px] opacity-70">{UNDO_REDO_COST}💎</span>
        </button>
        <button
          onClick={handleRedo}
          disabled={redoStack.current.length === 0}
          className="rounded-lg bg-accent/20 px-2.5 py-1.5 text-xs font-medium text-accent hover:bg-accent/30 flex items-center gap-1 disabled:opacity-30 disabled:cursor-not-allowed"
          title={`Redo (${UNDO_REDO_COST} 💎)`}
        >
          <Redo2 size={14} /> <span className="hidden sm:inline">Redo</span> <span className="text-[10px] opacity-70">{UNDO_REDO_COST}💎</span>
        </button>

        <button onClick={clearAll} className="rounded-lg bg-destructive/20 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/30 ml-auto">
          🗑️ Clear
        </button>
      </div>
    </div>
  );
}
