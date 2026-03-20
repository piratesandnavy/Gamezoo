import { useState, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playScore, playInvalid, playVictory, playSelect } from "@/lib/game-sounds";
import { useSpaceStart } from "@/hooks/use-space-start";

type Dot = { row: number; col: number };

function generateLevel(level: number) {
  const size = Math.min(4 + Math.floor(level / 2), 7);
  const pathLen = Math.min(3 + level, size * size - 1);
  const visited = new Set<string>();
  const path: Dot[] = [];

  let r = Math.floor(Math.random() * size);
  let c = Math.floor(Math.random() * size);
  path.push({ row: r, col: c });
  visited.add(`${r},${c}`);

  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  for (let i = 1; i < pathLen; i++) {
    const shuffled = dirs.sort(() => Math.random() - 0.5);
    let moved = false;
    for (const [dr, dc] of shuffled) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && !visited.has(`${nr},${nc}`)) {
        r = nr; c = nc;
        path.push({ row: r, col: c });
        visited.add(`${r},${c}`);
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }

  return { size, path };
}

export default function DotConnectGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [level, setLevel] = useState(1);
  const [puzzle, setPuzzle] = useState(() => generateLevel(1));
  const [userPath, setUserPath] = useState<Dot[]>([]);
  const [showPath, setShowPath] = useState(true);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [gameOver, setGameOver] = useState(false);

  useSpaceStart(() => setStarted(true), !started);

  // Show the path for a brief time, then hide
  const startLevel = useCallback((lvl: number) => {
    const p = generateLevel(lvl);
    setPuzzle(p);
    setUserPath([]);
    setShowPath(true);
    setTimeout(() => setShowPath(false), Math.max(1500 - lvl * 50, 500));
  }, []);

  const handleDotClick = useCallback((row: number, col: number) => {
    if (showPath || gameOver) return;
    const nextIdx = userPath.length;
    const expected = puzzle.path[nextIdx];

    if (expected && expected.row === row && expected.col === col) {
      const newPath = [...userPath, { row, col }];
      setUserPath(newPath);
      playSelect();

      if (newPath.length === puzzle.path.length) {
        // Level complete!
        const bonus = level * 100;
        setScore(s => s + bonus);
        playVictory();
        const nextLevel = level + 1;
        setLevel(nextLevel);
        setTimeout(() => startLevel(nextLevel), 800);
      }
    } else {
      playInvalid();
      const newLives = lives - 1;
      setLives(newLives);
      if (newLives <= 0) {
        setGameOver(true);
        if (!savedRef.current) {
          savedRef.current = true;
          onGameOver(score, Math.round((Date.now() - startRef.current) / 1000));
        }
      } else {
        // Retry level — show path again
        setUserPath([]);
        setShowPath(true);
        setTimeout(() => setShowPath(false), Math.max(1500 - level * 50, 500));
      }
    }
  }, [showPath, gameOver, userPath, puzzle, level, lives, score, onGameOver, startLevel]);

  if (!started) return (
    <div className="text-center space-y-4 py-8">
      <p className="text-[11rem] leading-none animate-float">🔵</p>
      <p className="font-display text-4xl text-foreground">DOT CONNECT</p>
      <p className="text-sm text-muted-foreground">Memorize the path, then tap dots in order. 3 lives.</p>
      <button onClick={() => { setStarted(true); startLevel(1); }} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">CONNECT</button>
    </div>
  );

  const pathSet = new Set(showPath ? puzzle.path.map((d, i) => `${d.row},${d.col},${i}`) : []);
  const userSet = new Set(userPath.map(d => `${d.row},${d.col}`));

  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 relative">
      <div className="flex items-center gap-4">
        <p className="font-display text-xs tracking-wider text-muted-foreground">LEVEL {level}</p>
        <p className="font-display text-xs tracking-wider text-foreground">SCORE {score}</p>
        <p className="font-display text-xs tracking-wider text-destructive">{"❤️".repeat(lives)}</p>
      </div>

      {showPath && <p className="font-display text-xs text-neon-yellow animate-pulse">MEMORIZE THE PATH!</p>}

      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${puzzle.size}, 1fr)` }}>
        {Array.from({ length: puzzle.size * puzzle.size }).map((_, i) => {
          const row = Math.floor(i / puzzle.size);
          const col = i % puzzle.size;
          const key = `${row},${col}`;
          const isInPath = puzzle.path.some(d => d.row === row && d.col === col);
          const pathIdx = puzzle.path.findIndex(d => d.row === row && d.col === col);
          const isShowingPath = showPath && isInPath;
          const isUserSelected = userSet.has(key);

          return (
            <motion.button
              key={key}
              onClick={() => handleDotClick(row, col)}
              whileTap={{ scale: 0.8 }}
              className={`w-10 h-10 md:w-12 md:h-12 rounded-full border-2 transition-all font-display text-xs ${
                isShowingPath
                  ? "bg-primary/40 border-primary text-primary-foreground"
                  : isUserSelected
                  ? "bg-neon-green/30 border-neon-green/60"
                  : "bg-muted/20 border-border/40 hover:bg-muted/40"
              }`}
            >
              {isShowingPath ? pathIdx + 1 : isUserSelected ? "✓" : ""}
            </motion.button>
          );
        })}
      </div>

      {gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 flex items-center justify-center bg-background/70 backdrop-blur-sm z-10">
          <div className="text-center space-y-3">
            <p className="font-display text-xl text-destructive">GAME OVER 🔵</p>
            <p className="text-muted-foreground">Reached Level {level} • Score: {score}</p>
            <button onClick={() => { savedRef.current = false; setLevel(1); setScore(0); setLives(3); setGameOver(false); startLevel(1); }} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">RETRY</button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
