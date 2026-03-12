import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playSelect, playScore, playInvalid, playVictory, playGameOver } from "@/lib/game-sounds";

const SIZE = 10;
const MINES = 15;

type Cell = { mine: boolean; revealed: boolean; flagged: boolean; adjacent: number };

function createBoard(): Cell[][] {
  const board: Cell[][] = Array.from({length: SIZE}, () =>
    Array.from({length: SIZE}, () => ({mine: false, revealed: false, flagged: false, adjacent: 0}))
  );
  let placed = 0;
  while (placed < MINES) {
    const x = Math.floor(Math.random() * SIZE), y = Math.floor(Math.random() * SIZE);
    if (!board[y][x].mine) { board[y][x].mine = true; placed++; }
  }
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++)
      if (!board[y][x].mine) {
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const ny = y+dy, nx = x+dx;
          if (ny >= 0 && ny < SIZE && nx >= 0 && nx < SIZE && board[ny][nx].mine) count++;
        }
        board[y][x].adjacent = count;
      }
  return board;
}

export default function MinesweeperGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [board, setBoard] = useState<Cell[][]>(() => createBoard());
  const [gameOver, setGameOver] = useState(false);
  const [won, setWon] = useState(false);
  const [flagMode, setFlagMode] = useState(false);

  const reveal = (x: number, y: number) => {
    if (gameOver) return;
    const b = board.map(r => r.map(c => ({...c})));
    if (b[y][x].flagged || b[y][x].revealed) return;
    if (flagMode) { b[y][x].flagged = !b[y][x].flagged; playInvalid(); setBoard(b); return; }
    if (b[y][x].mine) { b[y][x].revealed = true; setBoard(b); playGameOver(); setGameOver(true); return; }
    // Flood fill
    const stack = [[x,y]];
    while (stack.length) {
      const [cx, cy] = stack.pop()!;
      if (cx < 0 || cx >= SIZE || cy < 0 || cy >= SIZE) continue;
      if (b[cy][cx].revealed || b[cy][cx].mine || b[cy][cx].flagged) continue;
      b[cy][cx].revealed = true;
      if (b[cy][cx].adjacent === 0) {
        for (let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) stack.push([cx+dx,cy+dy]);
      }
    }
    setBoard(b);
    playSelect();
    const unrevealed = b.flat().filter(c => !c.revealed && !c.mine).length;
    if (unrevealed === 0) { playVictory(); setWon(true); setGameOver(true); }
  };

  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      const revealed = board.flat().filter(c => c.revealed && !c.mine).length;
      const sc = won ? 1000 + revealed * 10 : revealed * 10;
      onGameOver(sc, Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [gameOver, won, board, onGameOver]);

  const restart = () => {
    savedRef.current = false; startRef.current = Date.now();
    setBoard(createBoard()); setGameOver(false); setWon(false); setStarted(true); setFlagMode(false);
  };

  const flagCount = board.flat().filter(c => c.flagged).length;
  const numColors = ["","text-primary","text-neon-green","text-secondary","text-accent","text-neon-yellow","text-primary","text-foreground","text-muted-foreground"];

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">💣</p>
        <p className="font-display text-4xl text-foreground">MINE SWEEP</p>
        <p className="text-sm text-muted-foreground">Reveal cells without hitting mines. Use logic to survive!</p>
        <button onClick={restart} className="rounded-lg bg-neon-green px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">SWEEP</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Earn points for each safe cell revealed, 💎 gems for winning!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-neon-green">💣 {MINES - flagCount}</span>
        <button onClick={() => setFlagMode(!flagMode)} className={`rounded px-3 py-1 text-xs font-display ${flagMode ? "bg-neon-yellow text-background" : "bg-muted text-foreground"}`}>
          {flagMode ? "🚩 FLAG" : "👆 REVEAL"}
        </button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <div className="grid gap-px rounded-lg overflow-hidden bg-border/20" style={{gridTemplateColumns: `repeat(${SIZE}, 1fr)`,aspectRatio:'10/10',height:'100%',maxWidth:'100%'}}>
          {board.map((row, y) => row.map((cell, x) => (
            <div
              key={`${x}-${y}`}
              onClick={() => reveal(x, y)}
              onContextMenu={(e) => { e.preventDefault(); setFlagMode(true); reveal(x, y); setFlagMode(false); }}
              className={`aspect-square flex items-center justify-center text-xs font-bold cursor-pointer select-none transition-colors ${
                cell.revealed ? (cell.mine ? "bg-destructive/30" : "bg-muted/30") : "bg-muted hover:bg-muted/70"
              }`}
            >
              {cell.flagged && !cell.revealed ? "🚩" :
               cell.revealed && cell.mine ? "💣" :
               cell.revealed && cell.adjacent > 0 ? <span className={numColors[cell.adjacent]}>{cell.adjacent}</span> : ""}
            </div>
          )))}
        </div>
      </div>
      {gameOver && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3">
          <p className={`font-display text-xl ${won ? "text-neon-green" : "text-destructive"}`}>{won ? "YOU WIN!" : "BOOM!"}</p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
