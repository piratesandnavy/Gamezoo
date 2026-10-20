import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import type { GameComponentProps } from "@/pages/GamePage";
import GameOverScreen from "@/components/games/GameOverScreen";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { useScreenShake } from "@/hooks/use-screen-shake";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { playMove, playDrop, playCapture, playLevelUp, playGameOver, playVictory } from "@/lib/game-sounds";
import { fireConfetti } from "@/lib/confetti";

/* ── Constants ─────────────────────────────────── */
const COLS = 10;
const ROWS = 20;
const DAS_DELAY = 150;
const DAS_REPEAT = 50;
const LOCK_DELAY_MS = 500;

const SHAPES = [
  [[1,1,1,1]],           // I
  [[1,1],[1,1]],         // O
  [[0,1,0],[1,1,1]],     // T
  [[1,0,0],[1,1,1]],     // J
  [[0,0,1],[1,1,1]],     // L
  [[1,1,0],[0,1,1]],     // S
  [[0,1,1],[1,1,0]],     // Z
];

const PIECE_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--secondary))",
  "hsl(var(--accent))",
  "hsl(var(--neon-yellow, 50 100% 50%))",
  "hsl(var(--neon-green, 120 100% 50%))",
  "hsl(190 90% 50%)",
  "hsl(330 90% 55%)",
];

type Board = (number | null)[][]; // store color index
type Piece = { shape: number[][]; ci: number; x: number; y: number };

/* ── Helpers ───────────────────────────────────── */
function emptyBoard(): Board {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function rotate(shape: number[][]): number[][] {
  const rows = shape.length, cols = shape[0].length;
  return Array.from({ length: cols }, (_, c) =>
    Array.from({ length: rows }, (_, r) => shape[rows - 1 - r][c])
  );
}

function canPlace(board: Board, shape: number[][], px: number, py: number) {
  for (let y = 0; y < shape.length; y++)
    for (let x = 0; x < shape[y].length; x++)
      if (shape[y][x]) {
        const nx = px + x, ny = py + y;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return false;
        if (ny >= 0 && board[ny][nx] !== null) return false;
      }
  return true;
}

function ghostY(board: Board, shape: number[][], px: number, py: number) {
  let gy = py;
  while (canPlace(board, shape, px, gy + 1)) gy++;
  return gy;
}

function wallKick(board: Board, shape: number[][], px: number, py: number): number | null {
  for (const dx of [0, -1, 1, -2, 2]) {
    if (canPlace(board, shape, px + dx, py)) return dx;
  }
  return null;
}

function randomIdx() {
  return Math.floor(Math.random() * SHAPES.length);
}

/* ── Mini Preview Component ────────────────────── */
function PiecePreview({ shape, ci, label }: { shape: number[][] | null; ci: number; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground/70">{label}</span>
      <div className="w-12 h-12 flex items-center justify-center rounded bg-muted/30 border border-border/20">
        {shape ? (
          <div className="grid gap-px" style={{ gridTemplateColumns: `repeat(${shape[0].length}, 10px)` }}>
            {shape.map((row, y) => row.map((cell, x) => (
              <div
                key={`${x}-${y}`}
                className="w-[10px] h-[10px] rounded-sm"
                style={{ background: cell ? PIECE_COLORS[ci] : "transparent" }}
              />
            )))}
          </div>
        ) : (
          <span className="text-muted-foreground/30 text-xs">—</span>
        )}
      </div>
    </div>
  );
}

/* ── Main Component ────────────────────────────── */
export default function TetrisGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [piece, setPiece] = useState<Piece>({ shape: SHAPES[0], ci: 0, x: 3, y: 0 });
  const [nextIdx, setNextIdx] = useState(randomIdx);
  const [holdIdx, setHoldIdx] = useState<number | null>(null);
  const [holdUsed, setHoldUsed] = useState(false);
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [combo, setCombo] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [clearingRows, setClearingRows] = useState<number[]>([]);
  const [lockTimer, setLockTimer] = useState<NodeJS.Timeout | null>(null);

  const boardRef = useRef(board);
  const pieceRef = useRef(piece);
  boardRef.current = board;
  pieceRef.current = piece;

  const difficulty = useDifficulty(score, baseDifficulty);
  const { shakeClass, triggerShake } = useScreenShake();

  /* ── Spawn ─────────────────────────────────── */
  const spawnPiece = useCallback((overrideIdx?: number) => {
    const idx = overrideIdx ?? nextIdx;
    const newPiece: Piece = { shape: SHAPES[idx], ci: idx, x: Math.floor((COLS - SHAPES[idx][0].length) / 2), y: 0 };
    if (!canPlace(boardRef.current, newPiece.shape, newPiece.x, newPiece.y)) {
      setGameOver(true);
      return;
    }
    setPiece(newPiece);
    pieceRef.current = newPiece;
    if (overrideIdx === undefined) setNextIdx(randomIdx());
    setHoldUsed(false);
    setLockTimer(null);
  }, [nextIdx]);

  /* ── Lock Piece ────────────────────────────── */
  const lockPiece = useCallback(() => {
    setLockTimer(null);
    const b = boardRef.current.map(r => [...r]);
    const p = pieceRef.current;
    for (let y = 0; y < p.shape.length; y++)
      for (let x = 0; x < p.shape[y].length; x++)
        if (p.shape[y][x] && p.y + y >= 0) b[p.y + y][p.x + x] = p.ci;

    // Find full rows
    const fullRows: number[] = [];
    b.forEach((row, i) => { if (row.every(c => c !== null)) fullRows.push(i); });

    if (fullRows.length > 0) {
      // Flash animation
      setClearingRows(fullRows);
      boardRef.current = b;
      setBoard(b);

      setTimeout(() => {
        setClearingRows([]);
        const newBoard = b.filter((_, i) => !fullRows.includes(i));
        while (newBoard.length < ROWS) newBoard.unshift(Array(COLS).fill(null));
        setBoard(newBoard);
        boardRef.current = newBoard;

        const cleared = fullRows.length;
        playCapture();

        // Shake intensity based on lines
        if (cleared >= 4) { triggerShake("heavy"); playVictory(); fireConfetti(); }
        else if (cleared >= 2) triggerShake("medium");
        else triggerShake("light");

        setCombo(prev => {
          const newCombo = prev + 1;
          const comboMultiplier = 1 + (newCombo - 1) * 0.5;
          const basePts = [0, 100, 300, 500, 800][cleared] ?? 800;
          const pts = Math.round(basePts * level * comboMultiplier);
          setScore(s => s + pts);
          return newCombo;
        });

        setLines(l => {
          const nl = l + cleared;
          const newLevel = Math.floor(nl / 10) + 1;
          if (newLevel > level) playLevelUp();
          setLevel(newLevel);
          return nl;
        });

        spawnPiece();
      }, 200);
    } else {
      playDrop();
      setCombo(0);
      setBoard(b);
      boardRef.current = b;
      spawnPiece();
    }
  }, [level, spawnPiece, triggerShake]);

  /* ── Lock Delay Logic ──────────────────────── */
  const startLockDelay = useCallback(() => {
    setLockTimer(prev => {
      if (prev) clearTimeout(prev);
      return setTimeout(() => lockPiece(), LOCK_DELAY_MS);
    });
  }, [lockPiece]);

  const resetLockDelay = useCallback(() => {
    setLockTimer(prev => {
      if (prev) {
        clearTimeout(prev);
        return setTimeout(() => lockPiece(), LOCK_DELAY_MS);
      }
      return null;
    });
  }, [lockPiece]);

  /* ── Movement ──────────────────────────────── */
  const moveDown = useCallback(() => {
    const p = pieceRef.current;
    if (canPlace(boardRef.current, p.shape, p.x, p.y + 1)) {
      setPiece(prev => ({ ...prev, y: prev.y + 1 }));
      // If the piece just landed, start lock delay
      if (!canPlace(boardRef.current, p.shape, p.x, p.y + 2)) {
        startLockDelay();
      }
    } else {
      startLockDelay();
    }
  }, [startLockDelay]);

  const move = useCallback((dx: number) => {
    const p = pieceRef.current;
    if (canPlace(boardRef.current, p.shape, p.x + dx, p.y)) {
      playMove();
      setPiece(prev => ({ ...prev, x: prev.x + dx }));
      resetLockDelay();
    }
  }, [resetLockDelay]);

  const rotatePiece = useCallback(() => {
    const p = pieceRef.current;
    const rotated = rotate(p.shape);
    const kick = wallKick(boardRef.current, rotated, p.x, p.y);
    if (kick !== null) {
      playMove();
      setPiece(prev => ({ ...prev, shape: rotated, x: prev.x + kick }));
      resetLockDelay();
    }
  }, [resetLockDelay]);

  const hardDrop = useCallback(() => {
    const p = pieceRef.current;
    const gy = ghostY(boardRef.current, p.shape, p.x, p.y);
    const dropDist = gy - p.y;
    setScore(s => s + dropDist * 2);
    setPiece(prev => ({ ...prev, y: gy }));
    // Clear any existing lock timer and lock immediately
    setLockTimer(prev => { if (prev) clearTimeout(prev); return null; });
    setTimeout(() => lockPiece(), 0);
  }, [lockPiece]);

  const holdPiece = useCallback(() => {
    if (holdUsed) return;
    const p = pieceRef.current;
    setHoldUsed(true);
    if (holdIdx !== null) {
      const swapIdx = holdIdx;
      setHoldIdx(p.ci);
      spawnPiece(swapIdx);
    } else {
      setHoldIdx(p.ci);
      spawnPiece();
    }
  }, [holdUsed, holdIdx, spawnPiece]);

  /* ── Keyboard ──────────────────────────────── */
  useEffect(() => {
    if (!started || gameOver) return;
    const handler = (e: KeyboardEvent) => {
      switch (e.key) {
        case "ArrowLeft": e.preventDefault(); move(-1); break;
        case "ArrowRight": e.preventDefault(); move(1); break;
        case "ArrowDown": e.preventDefault(); moveDown(); break;
        case "ArrowUp": case "z": e.preventDefault(); rotatePiece(); break;
        case " ": e.preventDefault(); hardDrop(); break;
        case "c": case "C": e.preventDefault(); holdPiece(); break;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [started, gameOver, move, moveDown, rotatePiece, hardDrop, holdPiece]);

  // Tesla steering wheel: scroll = move left/right, press = hard drop
  useTeslaInput({
    onUp: () => rotatePiece(),
    onDown: () => moveDown(),
    onLeft: () => move(-1),
    onRight: () => move(1),
    onConfirm: () => hardDrop(),
  }, started && !gameOver);

  /* ── Gravity Tick ──────────────────────────── */
  useEffect(() => {
    if (!started || gameOver || clearingRows.length > 0) return;
    const baseSpeed = Math.max(80, 1000 / difficulty.speedMultiplier - (level - 1) * 50);
    const interval = setInterval(moveDown, baseSpeed);
    return () => clearInterval(interval);
  }, [started, gameOver, level, moveDown, difficulty.speedMultiplier, clearingRows]);

  /* ── Game Over ─────────────────────────────── */
  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      playGameOver();
      onGameOver(score, Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [gameOver, score, onGameOver]);

  /* ── Restart ───────────────────────────────── */
  const restart = () => {
    savedRef.current = false;
    startRef.current = Date.now();
    const b = emptyBoard();
    setBoard(b);
    boardRef.current = b;
    setScore(0); setLines(0); setLevel(1); setCombo(0);
    setGameOver(false); setStarted(true);
    setHoldIdx(null); setHoldUsed(false);
    setClearingRows([]);
    setLockTimer(null);
    const idx = randomIdx();
    const p: Piece = { shape: SHAPES[idx], ci: idx, x: Math.floor((COLS - SHAPES[idx][0].length) / 2), y: 0 };
    setPiece(p);
    pieceRef.current = p;
    setNextIdx(randomIdx());
  };

  useSpaceStart(restart, !started);

  /* ── DAS Controls ──────────────────────────── */
  const dasRef = useRef<{ timer: NodeJS.Timeout | null; interval: NodeJS.Timeout | null }>({ timer: null, interval: null });
  const clearDAS = () => {
    if (dasRef.current.timer) clearTimeout(dasRef.current.timer);
    if (dasRef.current.interval) clearInterval(dasRef.current.interval);
    dasRef.current = { timer: null, interval: null };
  };
  const startDAS = (action: () => void) => {
    clearDAS();
    action();
    dasRef.current.timer = setTimeout(() => {
      dasRef.current.interval = setInterval(action, DAS_REPEAT);
    }, DAS_DELAY);
  };

  /* ── Start Screen ──────────────────────────── */
  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🟦</p>
        <p className="font-display text-4xl text-foreground">BLOCK DROP</p>
        <p className="text-sm text-muted-foreground">Arrow keys • ↑ rotate • Space drop • C hold</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">START GAME</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Starts easy, speeds up as you score!</p>
      </div>
    );
  }

  /* ── Build Display Grid ────────────────────── */
  const gy = ghostY(board, piece.shape, piece.x, piece.y);
  const display: (number | null)[][] = board.map(r => [...r]);
  const ghostCells = new Set<string>();
  const pieceCells = new Set<string>();

  // Ghost
  for (let y = 0; y < piece.shape.length; y++)
    for (let x = 0; x < piece.shape[y].length; x++)
      if (piece.shape[y][x] && gy + y >= 0 && gy + y < ROWS)
        ghostCells.add(`${piece.x + x}-${gy + y}`);

  // Active piece
  for (let y = 0; y < piece.shape.length; y++)
    for (let x = 0; x < piece.shape[y].length; x++)
      if (piece.shape[y][x] && piece.y + y >= 0 && piece.y + y < ROWS) {
        display[piece.y + y][piece.x + x] = piece.ci;
        pieceCells.add(`${piece.x + x}-${piece.y + y}`);
      }

  // Danger zone: stack above row 4
  const dangerActive = board.slice(0, 5).some(row => row.some(c => c !== null));

  if (gameOver) return <GameOverScreen gameId="tetris" score={score} statLine={`Lines ${lines} · Level ${level}`} onRestart={restart} skipSave />;

  return (
    <div className={`flex flex-col w-full gap-1 touch-none ${shakeClass}`}>
      {/* HUD */}
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-3 py-1.5 text-sm flex-shrink-0">
        <PiecePreview shape={holdIdx !== null ? SHAPES[holdIdx] : null} ci={holdIdx ?? 0} label="Hold" />
        <div className="flex flex-col items-center">
          <span className="font-display text-primary text-xs">LVL {level}</span>
          <DifficultyBadge difficulty={difficulty} />
          {combo > 1 && (
            <span className="font-display text-accent text-xs animate-scale-in">x{combo} COMBO</span>
          )}
        </div>
        <span className="font-display text-neon-yellow text-lg">🏆 {score}</span>
        <PiecePreview shape={SHAPES[nextIdx]} ci={nextIdx} label="Next" />
      </div>

      {/* Board */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center relative">
        <div
          className={`grid gap-0 rounded-lg overflow-hidden border border-border/30 relative bg-muted/20 ${dangerActive ? "shadow-[inset_0_0_20px_hsl(0_80%_50%/0.15)]" : ""}`}
          style={{
            gridTemplateColumns: `repeat(${COLS}, 1fr)`,
            aspectRatio: "10 / 20",
            height: "60vh",
            width: "auto",
          }}
        >
          {display.map((row, y) => row.map((cell, x) => {
            const key = `${x}-${y}`;
            const isClearing = clearingRows.includes(y);
            const isGhost = ghostCells.has(key) && !pieceCells.has(key);
            const isPiece = pieceCells.has(key);

            let bg = "transparent";
            if (isClearing) bg = "hsl(0 0% 100%)";
            else if (cell !== null) bg = PIECE_COLORS[cell];
            else if (isGhost) bg = PIECE_COLORS[piece.ci];

            return (
              <div
                key={key}
                className={`border border-border/5 ${isClearing ? "animate-scale-in" : ""}`}
                style={{
                  background: bg,
                  opacity: isGhost && !isPiece && cell === null ? 0.2 : 1,
                  boxShadow: isPiece ? `inset 0 0 6px hsl(0 0% 100% / 0.3)` : cell !== null && !isClearing ? `inset 0 0 4px hsl(0 0% 0% / 0.2)` : "none",
                }}
              />
            );
          }))}
        </div>

        {/* On-Screen Controls */}
        {!gameOver && <div className="flex gap-4 mt-2 flex-shrink-0 select-none">
          {/* Left cluster */}
          <div className="flex gap-1">
            <button
              onPointerDown={() => startDAS(() => move(-1))}
              onPointerUp={clearDAS}
              onPointerLeave={clearDAS}
              className="rounded-lg bg-muted/80 w-12 h-12 flex items-center justify-center font-bold text-lg active:bg-primary/30 touch-none"
            >←</button>
            <button
              onPointerDown={() => moveDown()}
              className="rounded-lg bg-muted/80 w-12 h-12 flex items-center justify-center font-bold text-lg active:bg-primary/30 touch-none"
            >↓</button>
            <button
              onPointerDown={() => startDAS(() => move(1))}
              onPointerUp={clearDAS}
              onPointerLeave={clearDAS}
              className="rounded-lg bg-muted/80 w-12 h-12 flex items-center justify-center font-bold text-lg active:bg-primary/30 touch-none"
            >→</button>
          </div>
          {/* Right cluster */}
          <div className="flex gap-1">
            <button
              onPointerDown={rotatePiece}
              className="rounded-lg bg-muted/80 w-12 h-12 flex items-center justify-center font-bold text-lg active:bg-primary/30 touch-none"
            >↻</button>
            <button
              onPointerDown={hardDrop}
              className="rounded-lg bg-accent/30 w-12 h-12 flex items-center justify-center font-bold text-lg active:bg-accent/50 touch-none"
            >⬇</button>
            <button
              onPointerDown={holdPiece}
              className="rounded-lg bg-secondary/30 w-12 h-12 flex items-center justify-center font-bold text-xs active:bg-secondary/50 touch-none"
            >HOLD</button>
          </div>
        </div>}

        {gameOver && (
          <GameOverScreen
            gameId="tetris"
            skipSave
            score={score}
            statLine={`Lines: ${lines} • Lvl ${level}`}
            onRestart={restart}
          />
        )}
      </div>
    </div>
  );
}
