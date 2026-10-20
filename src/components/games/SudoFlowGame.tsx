import { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playSelect, playScore, playInvalid, playVictory } from "@/lib/game-sounds";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { useSpaceStart } from "@/hooks/use-space-start";
import { Undo2, Eraser, PenLine } from "lucide-react";
import ProHistoryButton from "@/components/games/ProHistoryButton";

/* ── Puzzle generator ─────────────────────────────────────── */
function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function solveSudoku(board: number[][]): boolean {
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
    if (board[r][c] !== 0) continue;
    for (const n of shuffleArray([1,2,3,4,5,6,7,8,9])) {
      if (isValid(board, r, c, n)) { board[r][c] = n; if (solveSudoku(board)) return true; board[r][c] = 0; }
    }
    return false;
  }
  return true;
}

function isValid(board: number[][], r: number, c: number, n: number): boolean {
  for (let i = 0; i < 9; i++) { if (board[r][i] === n || board[i][c] === n) return false; }
  const br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
  for (let i = br; i < br + 3; i++) for (let j = bc; j < bc + 3; j++) { if (board[i][j] === n) return false; }
  return true;
}

function generatePuzzle(difficulty: string): { grid: number[][]; solution: number[][] } {
  const board = Array.from({ length: 9 }, () => Array(9).fill(0));
  solveSudoku(board);
  const solution = board.map(r => [...r]);
  const blanks = difficulty === "easy" ? 30 : difficulty === "medium" ? 40 : difficulty === "hard" ? 50 : 56;
  const cells = shuffleArray(Array.from({ length: 81 }, (_, i) => i));
  for (let i = 0; i < blanks; i++) { const idx = cells[i]; board[Math.floor(idx / 9)][idx % 9] = 0; }
  return { grid: board, solution };
}

const DIFFICULTIES = ["easy", "medium", "hard", "expert"] as const;

type Notes = Record<string, Set<number>>;

export default function SudoFlowGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [difficulty, setDifficulty] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [puzzle, setPuzzle] = useState<ReturnType<typeof generatePuzzle> | null>(null);
  const [grid, setGrid] = useState<number[][]>([]);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [errors, setErrors] = useState<Set<string>>(new Set());
  const [won, setWon] = useState(false);
  const [undoStack, setUndoStack] = useState<{ grid: number[][]; errors: Set<string> }[]>([]);
  const [notesMode, setNotesMode] = useState(false);
  const [notes, setNotes] = useState<Notes>({});
  const [guessHighlight, setGuessHighlight] = useState<number | null>(null);
  const [teslaDigit, setTeslaDigit] = useState(1);

  useSpaceStart(() => {}, false); // disabled — we use difficulty picker

  useTeslaInput({
    onUp: () => setSelected(prev => { if (!prev) return [0, 0]; return [Math.max(0, prev[0] - 1), prev[1]]; }),
    onDown: () => setSelected(prev => { if (!prev) return [0, 0]; return [Math.min(8, prev[0] + 1), prev[1]]; }),
    onLeft: () => setTeslaDigit(d => d <= 1 ? 9 : d - 1),
    onRight: () => setTeslaDigit(d => d >= 9 ? 1 : d + 1),
    onConfirm: () => handleInput(teslaDigit),
  }, started && !won);

  const startGame = useCallback((diff: string) => {
    setDifficulty(diff);
    const p = generatePuzzle(diff);
    setPuzzle(p);
    setGrid(p.grid.map(r => [...r]));
    setSelected(null);
    setErrors(new Set());
    setWon(false);
    setUndoStack([]);
    setNotesMode(false);
    setNotes({});
    setStarted(true);
    startRef.current = Date.now();
    savedRef.current = false;
  }, []);

  const pushUndo = useCallback(() => {
    setUndoStack(prev => [...prev.slice(-30), { grid: grid.map(r => [...r]), errors: new Set(errors) }]);
  }, [grid, errors]);

  const handleInput = useCallback((n: number) => {
    if (!selected || won || !puzzle) return;
    const [r, c] = selected;
    if (puzzle.grid[r][c] !== 0) return;

    if (notesMode) {
      setNotes(prev => {
        const key = `${r},${c}`;
        const existing = new Set(prev[key] || []);
        if (existing.has(n)) existing.delete(n); else existing.add(n);
        return { ...prev, [key]: existing };
      });
      playSelect();
      return;
    }

    pushUndo();
    const ng = grid.map(r => [...r]); ng[r][c] = n; setGrid(ng);
    setNotes(prev => { const next = { ...prev }; delete next[`${r},${c}`]; return next; });
    const ne = new Set(errors);
    if (n !== puzzle.solution[r][c]) { ne.add(`${r},${c}`); playInvalid(); } else { ne.delete(`${r},${c}`); playScore(); }
    setErrors(ne);
    if (ng.every((row, ri) => row.every((cell, ci) => cell === puzzle.solution[ri][ci]))) { playVictory(); setWon(true); }
  }, [selected, won, puzzle, grid, errors, notesMode, pushUndo]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setGrid(prev.grid); setErrors(prev.errors);
    setUndoStack(s => s.slice(0, -1));
    playSelect();
  }, [undoStack]);

  const handleErase = useCallback(() => {
    if (!selected || !puzzle) return;
    const [r, c] = selected;
    if (puzzle.grid[r][c] !== 0) return;
    pushUndo();
    const ng = grid.map(r => [...r]); ng[r][c] = 0; setGrid(ng);
    const ne = new Set(errors); ne.delete(`${r},${c}`); setErrors(ne);
    setNotes(prev => { const next = { ...prev }; delete next[`${r},${c}`]; return next; });
    playSelect();
  }, [selected, puzzle, grid, errors, pushUndo]);

  useEffect(() => {
    if (!started) return;
    const handler = (e: KeyboardEvent) => {
      e.preventDefault();
      const n = parseInt(e.key); if (n >= 1 && n <= 9) handleInput(n);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [started, handleInput]);

  useEffect(() => {
    if (won && !savedRef.current) {
      savedRef.current = true;
      const diffBonus = difficulty === "easy" ? 1 : difficulty === "medium" ? 1.5 : difficulty === "hard" ? 2 : 3;
      onGameOver(Math.round((1000 - errors.size * 50) * diffBonus), Math.round((Date.now() - startRef.current) / 1000), true);
    }
  }, [won, errors, onGameOver, difficulty]);

  // Difficulty picker
  if (!started) return (
    <div className="text-center space-y-6 py-8">
      <p className="text-[11rem] leading-none animate-float">🔢</p>
      <p className="font-display text-4xl text-foreground">SUDOFLOW</p>
      <p className="text-sm text-muted-foreground">Unlimited Sudoku. Pick your difficulty.</p>
      <div className="flex flex-wrap justify-center gap-2">
        {DIFFICULTIES.map(d => (
          <button key={d} onClick={() => startGame(d)} className="rounded-lg bg-muted px-5 py-2.5 font-display text-sm tracking-wider text-foreground hover:bg-primary/20 transition-colors capitalize">
            {d}
          </button>
        ))}
      </div>
    </div>
  );

  if (!puzzle) return null;

  return (
    <div className="flex flex-col h-full w-full gap-2 relative">
      <div className="flex items-center justify-between px-1">
        <span className="font-display text-xs tracking-wider text-muted-foreground capitalize">{difficulty}</span>
        <button onClick={() => { setStarted(false); setPuzzle(null); }} className="font-display text-xs tracking-wider text-muted-foreground hover:text-foreground">CHANGE</button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <div className="grid gap-0 border-2 border-primary/30 rounded-lg overflow-hidden" style={{ gridTemplateColumns: "repeat(9,1fr)", aspectRatio: "1/1", width: "100%", maxWidth: "100%" }}>
          {grid.map((row, r) => row.map((cell, c) => {
            const isFixed = puzzle.grid[r][c] !== 0;
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const isErr = errors.has(`${r},${c}`);
            const isHighlighted = guessHighlight !== null && cell === guessHighlight && cell !== 0;
            const borderR = c === 2 || c === 5 ? "border-r-2 border-r-primary/40" : "";
            const borderB = r === 2 || r === 5 ? "border-b-2 border-b-primary/40" : "";
            const cellNotes = notes[`${r},${c}`];
            return (
              <div key={`${r}-${c}`} onClick={() => { if (!isFixed) { setSelected([r, c]); playSelect(); } }}
                className={`aspect-square flex items-center justify-center text-base md:text-xl font-bold cursor-pointer border border-border/20 transition-colors ${borderR} ${borderB} ${isSel ? "bg-primary/20 ring-1 ring-primary/50" : isFixed ? "bg-muted/30" : "bg-muted/10 hover:bg-muted/20"} ${isErr ? "text-destructive" : isHighlighted ? "text-neon-yellow" : isFixed ? "text-foreground" : "text-primary"}`}>
                {cell ? cell : cellNotes && cellNotes.size > 0 ? (
                  <span className="text-[7px] md:text-[9px] text-muted-foreground leading-tight grid grid-cols-3 gap-0 w-full h-full p-px">
                    {[1,2,3,4,5,6,7,8,9].map(n => <span key={n} className="flex items-center justify-center">{cellNotes.has(n) ? n : ""}</span>)}
                  </span>
                ) : ""}
              </div>
            );
          }))}
        </div>
      </div>
      <div className="shrink-0 py-1 space-y-2">
        <div className="grid grid-cols-9 gap-1.5 mx-auto" style={{ maxWidth: 400 }}>
          {[1,2,3,4,5,6,7,8,9].map(n => (
            <button key={n} onClick={() => handleInput(n)} onMouseEnter={() => setGuessHighlight(n)} onMouseLeave={() => setGuessHighlight(null)}
              className="rounded-md bg-muted py-2.5 text-base font-bold text-foreground hover:bg-primary/20 active:bg-primary/30 transition-colors">{n}</button>
          ))}
        </div>
        <div className="flex items-center justify-center gap-3">
          <ProHistoryButton action="Undo" available={undoStack.length>0} icon={Undo2} onActivate={handleUndo} className="gap-1 rounded-md bg-muted px-3 py-2 text-xs font-display tracking-wider text-muted-foreground hover:bg-muted/80 hover:text-foreground disabled:opacity-30" iconClassName="h-3.5 w-3.5" />
          <button onClick={handleErase} className="flex items-center gap-1 rounded-md bg-muted px-3 py-2 text-xs font-display tracking-wider text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors">
            <Eraser className="h-3.5 w-3.5" /> ERASE
          </button>
          <button onClick={() => setNotesMode(!notesMode)} className={`flex items-center gap-1 rounded-md px-3 py-2 text-xs font-display tracking-wider transition-colors ${notesMode ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80"}`}>
            <PenLine className="h-3.5 w-3.5" /> NOTES
          </button>
        </div>
      </div>
      {won && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 flex items-center justify-center bg-background/70 backdrop-blur-sm z-10">
          <div className="text-center space-y-3">
            <p className="font-display text-xl text-neon-green">SOLVED! 🎉</p>
            <button onClick={() => { setStarted(false); setPuzzle(null); setWon(false); }} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">NEW PUZZLE</button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
