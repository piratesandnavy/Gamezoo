import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playSelect, playScore, playInvalid, playVictory, playGameOver } from "@/lib/game-sounds";
import { useTeslaInput } from "@/hooks/use-tesla-input";

type Difficulty = { label: string; size: number; mines: number };
const DIFFICULTIES: Difficulty[] = [
  { label: "Easy", size: 8, mines: 10 },
  { label: "Medium", size: 10, mines: 15 },
  { label: "Hard", size: 14, mines: 35 },
];

type Cell = { mine: boolean; revealed: boolean; flagged: boolean; adjacent: number };

function createBoard(size: number, mineCount: number): Cell[][] {
  const board: Cell[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({ mine: false, revealed: false, flagged: false, adjacent: 0 }))
  );
  let placed = 0;
  while (placed < mineCount) {
    const x = Math.floor(Math.random() * size), y = Math.floor(Math.random() * size);
    if (!board[y][x].mine) { board[y][x].mine = true; placed++; }
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (!board[y][x].mine) {
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const ny = y + dy, nx = x + dx;
          if (ny >= 0 && ny < size && nx >= 0 && nx < size && board[ny][nx].mine) count++;
        }
        board[y][x].adjacent = count;
      }
  return board;
}

export default function MinesweeperGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [diff, setDiff] = useState<Difficulty>(DIFFICULTIES[1]);
  const [started, setStarted] = useState(false);
  const [board, setBoard] = useState<Cell[][]>(() => createBoard(diff.size, diff.mines));
  const [gameOver, setGameOver] = useState(false);
  const [won, setWon] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Timer
  useEffect(() => {
    if (!started || gameOver) return;
    const id = setInterval(() => setElapsed(Math.round((Date.now() - startRef.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [started, gameOver]);

  const reveal = useCallback((x: number, y: number, flag = false) => {
    if (gameOver) return;
    const size = diff.size;
    const b = board.map(r => r.map(c => ({ ...c })));
    if (b[y][x].revealed) return;
    if (flag) { b[y][x].flagged = !b[y][x].flagged; playInvalid(); setBoard(b); return; }
    if (b[y][x].flagged) return;
    if (b[y][x].mine) { b[y][x].revealed = true; setBoard(b); playGameOver(); setGameOver(true); return; }
    // Flood fill
    const stack = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop()!;
      if (cx < 0 || cx >= size || cy < 0 || cy >= size) continue;
      if (b[cy][cx].revealed || b[cy][cx].mine || b[cy][cx].flagged) continue;
      b[cy][cx].revealed = true;
      if (b[cy][cx].adjacent === 0) {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) stack.push([cx + dx, cy + dy]);
      }
    }
    setBoard(b);
    playSelect();
    const unrevealed = b.flat().filter(c => !c.revealed && !c.mine).length;
    if (unrevealed === 0) { playVictory(); setWon(true); setGameOver(true); }
  }, [board, gameOver, diff.size]);

  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      const revealed = board.flat().filter(c => c.revealed && !c.mine).length;
      const sc = won ? 1000 + revealed * 10 : revealed * 10;
      onGameOver(sc, Math.round((Date.now() - startRef.current) / 1000), won);
    }
  }, [gameOver, won, board, onGameOver]);

  const restart = (d?: Difficulty) => {
    const difficulty = d || diff;
    if (d) setDiff(d);
    savedRef.current = false; startRef.current = Date.now();
    setBoard(createBoard(difficulty.size, difficulty.mines)); setGameOver(false); setWon(false); setStarted(true); setElapsed(0); setCursor([0,0]);
  };

  // Tesla cursor for grid navigation
  const [cursor,setCursor]=useState<[number,number]>([0,0]);
  useTeslaInput({
    onUp:()=>setCursor(([y,x])=>[Math.max(0,y-1),x]),
    onDown:()=>setCursor(([y,x])=>[Math.min(diff.size-1,y+1),x]),
    onLeft:()=>setCursor(([y,x])=>[y,Math.max(0,x-1)]),
    onRight:()=>setCursor(([y,x])=>[y,Math.min(diff.size-1,x+1)]),
    onConfirm:()=>reveal(cursor[1],cursor[0]),
    onBack:()=>reveal(cursor[1],cursor[0],true),
  },started&&!gameOver);

  const flagCount = board.flat().filter(c => c.flagged).length;
  const numColors = ["", "text-primary", "text-neon-green", "text-secondary", "text-accent", "text-neon-yellow", "text-primary", "text-foreground", "text-muted-foreground"];

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">💣</p>
        <p className="font-display text-4xl text-foreground">MINE SWEEP</p>
        <p className="text-sm text-muted-foreground">Reveal cells without hitting mines. Use logic to survive!</p>
        <div className="flex items-center justify-center gap-2">
          {DIFFICULTIES.map(d => (
            <button
              key={d.label}
              onClick={() => { setDiff(d); restart(d); }}
              className={`rounded-lg px-4 py-2 font-display text-xs tracking-wider transition-colors ${d.label === diff.label ? "bg-neon-green text-background" : "bg-muted text-foreground hover:bg-muted/70"}`}
            >
              {d.label.toUpperCase()}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Earn points for each safe cell revealed, 💎 gems for winning!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-neon-green">💣 {diff.mines - flagCount}</span>
        <span className="font-display text-xs text-muted-foreground">{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}</span>
        <span className="font-display text-[10px] tracking-wider text-muted-foreground">{diff.label.toUpperCase()}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <div
          className="grid gap-px rounded-lg overflow-hidden bg-border/20 w-full"
          style={{
            gridTemplateColumns: `repeat(${diff.size}, 1fr)`,
            aspectRatio: '1/1',
            maxWidth: 'min(100%, 50vh)',
          }}
        >
          {board.map((row, y) => row.map((cell, x) => (
            <div
              key={`${x}-${y}`}
              onClick={() => reveal(x, y)}
              onContextMenu={(e) => { e.preventDefault(); reveal(x, y, true); }}
              onTouchStart={() => { longPressRef.current = setTimeout(() => reveal(x, y, true), 400); }}
              onTouchEnd={() => { if (longPressRef.current) clearTimeout(longPressRef.current); }}
              onTouchMove={() => { if (longPressRef.current) clearTimeout(longPressRef.current); }}
              className={`aspect-square flex items-center justify-center font-bold cursor-pointer select-none transition-colors ${
                diff.size >= 14 ? "text-[9px]" : "text-xs"
              } ${
                cell.revealed ? (cell.mine ? "bg-destructive/30" : "bg-muted/30") : "bg-muted hover:bg-muted/70"
              } ${cursor[0]===y&&cursor[1]===x?"ring-2 ring-primary/60":""}`}
            >
              {cell.flagged && !cell.revealed ? "🚩" :
                cell.revealed && cell.mine ? "💣" :
                  cell.revealed && cell.adjacent > 0 ? <span className={numColors[cell.adjacent]}>{cell.adjacent}</span> : ""}
            </div>
          )))}
        </div>
      </div>
      <p className="text-center text-[9px] text-muted-foreground/50 font-display">Long-press or right-click to flag</p>
      {gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-3">
          <p className={`font-display text-xl ${won ? "text-neon-green" : "text-destructive"}`}>{won ? "YOU WIN!" : "BOOM!"}</p>
          <button onClick={() => restart()} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
