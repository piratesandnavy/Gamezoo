import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import GameOverScreen from "@/components/games/GameOverScreen";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playMove, playDrop, playCapture, playLevelUp, playGameOver } from "@/lib/game-sounds";

const COLS = 10;
const ROWS = 20;

const SHAPES = [
  [[1,1,1,1]],
  [[1,1],[1,1]],
  [[0,1,0],[1,1,1]],
  [[1,0,0],[1,1,1]],
  [[0,0,1],[1,1,1]],
  [[1,1,0],[0,1,1]],
  [[0,1,1],[1,1,0]],
];

const COLORS = ["bg-primary","bg-secondary","bg-accent","bg-neon-yellow","bg-neon-green","bg-primary","bg-secondary"];

type Board = (string | null)[][];

function rotate(shape: number[][]): number[][] {
  const rows = shape.length, cols = shape[0].length;
  return Array.from({length: cols}, (_, c) => Array.from({length: rows}, (_, r) => shape[rows - 1 - r][c]));
}

function canPlace(board: Board, shape: number[][], px: number, py: number) {
  for (let y = 0; y < shape.length; y++)
    for (let x = 0; x < shape[y].length; x++)
      if (shape[y][x]) {
        const nx = px + x, ny = py + y;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return false;
        if (ny >= 0 && board[ny][nx]) return false;
      }
  return true;
}

export default function TetrisGame({ gameId, onGameOver, controlsPortalRef }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [board, setBoard] = useState<Board>(() => Array.from({length: ROWS}, () => Array(COLS).fill(null)));
  const [piece, setPiece] = useState({shape: SHAPES[0], color: COLORS[0], x: 3, y: 0});
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const boardRef = useRef(board);
  const pieceRef = useRef(piece);
  boardRef.current = board;
  pieceRef.current = piece;

  const difficulty = useDifficulty(score, baseDifficulty);

  const spawnPiece = useCallback(() => {
    const idx = Math.floor(Math.random() * SHAPES.length);
    const newPiece = {shape: SHAPES[idx], color: COLORS[idx], x: 3, y: 0};
    if (!canPlace(boardRef.current, newPiece.shape, newPiece.x, newPiece.y)) {
      setGameOver(true);
      return;
    }
    setPiece(newPiece);
  }, []);

  const lockPiece = useCallback(() => {
    const b = boardRef.current.map(r => [...r]);
    const p = pieceRef.current;
    for (let y = 0; y < p.shape.length; y++)
      for (let x = 0; x < p.shape[y].length; x++)
        if (p.shape[y][x] && p.y + y >= 0) b[p.y + y][p.x + x] = p.color;
    let cleared = 0;
    const newBoard = b.filter(row => { if (row.every(c => c)) { cleared++; return false; } return true; });
    while (newBoard.length < ROWS) newBoard.unshift(Array(COLS).fill(null));
    setBoard(newBoard);
    boardRef.current = newBoard;
    if (cleared > 0) {
      playCapture();
      const pts = [0, 100, 300, 500, 800][cleared] * level;
      setScore(s => s + pts);
      setLines(l => {
        const nl = l + cleared;
        if (Math.floor(nl / 10) + 1 > level) playLevelUp();
        setLevel(Math.floor(nl / 10) + 1);
        return nl;
      });
    } else {
      playDrop();
    }
    spawnPiece();
  }, [level, spawnPiece]);

  const moveDown = useCallback(() => {
    const p = pieceRef.current;
    if (canPlace(boardRef.current, p.shape, p.x, p.y + 1)) {
      setPiece(prev => ({...prev, y: prev.y + 1}));
    } else {
      lockPiece();
    }
  }, [lockPiece]);

  const move = useCallback((dx: number) => {
    const p = pieceRef.current;
    if (canPlace(boardRef.current, p.shape, p.x + dx, p.y)) {
      playMove();
      setPiece(prev => ({...prev, x: prev.x + dx}));
    }
  }, []);

  const rotatePiece = useCallback(() => {
    const p = pieceRef.current;
    const rotated = rotate(p.shape);
    if (canPlace(boardRef.current, rotated, p.x, p.y))
      setPiece(prev => ({...prev, shape: rotated}));
  }, []);

  const hardDrop = useCallback(() => {
    const p = pieceRef.current;
    let ny = p.y;
    while (canPlace(boardRef.current, p.shape, p.x, ny + 1)) ny++;
    setPiece(prev => ({...prev, y: ny}));
    setTimeout(lockPiece, 0);
  }, [lockPiece]);

  useEffect(() => {
    if (!started || gameOver) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); move(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowDown") { e.preventDefault(); moveDown(); }
      else if (e.key === "ArrowUp" || e.key === "z") { e.preventDefault(); rotatePiece(); }
      else if (e.key === " ") { e.preventDefault(); hardDrop(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [started, gameOver, move, moveDown, rotatePiece, hardDrop]);

  useEffect(() => {
    if (!started || gameOver) return;
    // Base speed affected by difficulty: chill starts much slower
    const baseSpeed = Math.max(100, 1000 / difficulty.speedMultiplier - (level - 1) * 60);
    const interval = setInterval(moveDown, baseSpeed);
    return () => clearInterval(interval);
  }, [started, gameOver, level, moveDown, difficulty.speedMultiplier]);

  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      playGameOver();
      onGameOver(score, Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [gameOver, score, onGameOver]);

  const restart = () => {
    savedRef.current = false;
    startRef.current = Date.now();
    const b: Board = Array.from({length: ROWS}, () => Array(COLS).fill(null));
    setBoard(b);
    boardRef.current = b;
    setScore(0); setLines(0); setLevel(1); setGameOver(false); setStarted(true);
    const idx = Math.floor(Math.random() * SHAPES.length);
    const p = {shape: SHAPES[idx], color: COLORS[idx], x: 3, y: 0};
    setPiece(p);
    pieceRef.current = p;
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🟦</p>
        <p className="font-display text-4xl text-foreground">BLOCK DROP</p>
        <p className="text-sm text-muted-foreground">Stack blocks, clear lines. Arrow keys to move, ↑ to rotate, Space to drop.</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">START GAME</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Starts easy, speeds up as you score!</p>
      </div>
    );
  }

  const display = board.map(r => [...r]);
  for (let y = 0; y < piece.shape.length; y++)
    for (let x = 0; x < piece.shape[y].length; x++)
      if (piece.shape[y][x] && piece.y + y >= 0 && piece.y + y < ROWS)
        display[piece.y + y][piece.x + x] = piece.color;

  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-primary">LVL {level}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center relative">
        <div className="grid gap-px rounded-lg overflow-hidden bg-border/20" style={{gridTemplateColumns: `repeat(${COLS}, 1fr)`, aspectRatio: '10/20', width: 'min(88vw, 70vh)', maxWidth: '520px', minWidth: '220px'}}>
          {display.map((row, y) => row.map((cell, x) => (
            <div key={`${x}-${y}`} className={`aspect-square ${cell || "bg-muted/10"} border border-border/5`} />
          )))}
        </div>
        {(() => {
          const controls = (
            <div className="grid grid-cols-4 gap-2 max-w-[200px] mx-auto flex-shrink-0 mt-2">
              <button onClick={() => move(-1)} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">←</button>
              <button onClick={rotatePiece} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">↻</button>
              <button onClick={() => move(1)} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">→</button>
              <button onClick={hardDrop} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">⬇</button>
              <button onClick={moveDown} className="col-span-4 rounded bg-muted p-2 text-center font-bold active:bg-primary/20 text-xs">SOFT DROP</button>
            </div>
          );
          return controlsPortalRef?.current ? createPortal(controls, controlsPortalRef.current) : controls;
        })()}
        {gameOver && (
          <GameOverScreen gameId="tetris" score={score} statLine={`Lines: ${lines}`} onRestart={restart} />
        )}
      </div>
      </div>
  );
}
