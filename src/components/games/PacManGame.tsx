import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import GameOverScreen from "@/components/games/GameOverScreen";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playEat, playHit, playGameOver, playVictory, playCoin } from "@/lib/game-sounds";

// Level 1: Basic 10x10
const GRID_L1 = [
  "##########",
  "#....#...#",
  "#.##.#.#.#",
  "#........#",
  "#.##.##.##",
  "#........#",
  "##.#..#.##",
  "#........#",
  "#.##.##..#",
  "##########",
];

// Level 2: Larger 15x15 with power pellets (P)
const GRID_L2 = [
  "###############",
  "#P....#.....P.#",
  "#.###.#.###.#.#",
  "#.#...........#",
  "#.#.##.#.##.#.#",
  "#.............#",
  "###.#.###.#.###",
  "#.............#",
  "#.##.#...#.##.#",
  "#....#.#.#....#",
  "#.##.....#.##.#",
  "#.............#",
  "#.#.###.###.#.#",
  "#P...........P#",
  "###############",
];

interface MazeLevel {
  grid: string[];
  rows: number;
  cols: number;
  playerStart: { x: number; y: number };
  ghosts: Ghost[];
}

const LEVELS: MazeLevel[] = [
  {
    grid: GRID_L1,
    rows: GRID_L1.length,
    cols: GRID_L1[0].length,
    playerStart: { x: 1, y: 1 },
    ghosts: [{ x: 8, y: 1, dir: 0 }, { x: 1, y: 8, dir: 1 }, { x: 8, y: 8, dir: 2 }],
  },
  {
    grid: GRID_L2,
    rows: GRID_L2.length,
    cols: GRID_L2[0].length,
    playerStart: { x: 1, y: 1 },
    ghosts: [
      { x: 13, y: 1, dir: 0 },
      { x: 1, y: 13, dir: 1 },
      { x: 13, y: 13, dir: 2 },
      { x: 7, y: 7, dir: 3 },
    ],
  },
];

interface Ghost { x: number; y: number; dir: number; }

function initDots(grid: string[]) {
  const dots = new Set<string>();
  grid.forEach((r, y) => r.split("").forEach((c, x) => {
    if (c === "." || c === "P") dots.add(`${x},${y}`);
  }));
  return dots;
}

function initPowerPellets(grid: string[]) {
  const pellets = new Set<string>();
  grid.forEach((r, y) => r.split("").forEach((c, x) => {
    if (c === "P") pellets.add(`${x},${y}`);
  }));
  return pellets;
}

const POWER_DURATION = 5000; // 5 seconds

export default function PacManGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const gameAreaRef = useRef<HTMLDivElement>(null);

  const [level, setLevel] = useState(0);
  const [levelUnlocked, setLevelUnlocked] = useState(0); // highest unlocked level
  const currentLevel = LEVELS[level];

  const [px, setPx] = useState(currentLevel.playerStart.x);
  const [py, setPy] = useState(currentLevel.playerStart.y);
  const [dots, setDots] = useState(() => initDots(currentLevel.grid));
  const [powerPellets] = useState(() => initPowerPellets(currentLevel.grid));
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [gameOver, setGameOver] = useState(false);
  const [ghosts, setGhosts] = useState<Ghost[]>([...currentLevel.ghosts]);
  const [powered, setPowered] = useState(false);
  const [ghostsEaten, setGhostsEaten] = useState(0);
  const poweredTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pRef = useRef({ x: currentLevel.playerStart.x, y: currentLevel.playerStart.y });
  const ghostsRef = useRef(ghosts);
  ghostsRef.current = ghosts;
  const poweredRef = useRef(false);
  poweredRef.current = powered;

  const difficulty = useDifficulty(score, baseDifficulty);

  const grid = currentLevel.grid;
  const ROWS = currentLevel.rows;
  const COLS = currentLevel.cols;

  const canMove = useCallback((x: number, y: number) => {
    return x >= 0 && x < COLS && y >= 0 && y < ROWS && grid[y][x] !== "#";
  }, [COLS, ROWS, grid]);

  const activatePower = useCallback(() => {
    setPowered(true);
    poweredRef.current = true;
    if (poweredTimerRef.current) clearTimeout(poweredTimerRef.current);
    poweredTimerRef.current = setTimeout(() => {
      setPowered(false);
      poweredRef.current = false;
    }, POWER_DURATION);
  }, []);

  const movePlayer = useCallback((dx: number, dy: number) => {
    if (gameOver) return;
    const nx = pRef.current.x + dx, ny = pRef.current.y + dy;
    if (!canMove(nx, ny)) return;
    pRef.current = { x: nx, y: ny };
    setPx(nx); setPy(ny);
    const key = `${nx},${ny}`;

    // Check power pellet
    if (powerPellets.has(key)) {
      setDots(prev => {
        if (prev.has(key)) {
          const n = new Set(prev);
          n.delete(key);
          setScore(s => s + 50);
          activatePower();
          playCoin();
          return n;
        }
        return prev;
      });
    } else {
      setDots(prev => {
        if (prev.has(key)) {
          const n = new Set(prev);
          n.delete(key);
          setScore(s => s + 10);
          playEat();
          return n;
        }
        return prev;
      });
    }
  }, [gameOver, canMove, powerPellets, activatePower]);

  useEffect(() => {
    if (!started || gameOver) return;
    const handler = (e: KeyboardEvent) => {
      const map: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
      const dir = map[e.key]; if (dir) { e.preventDefault(); movePlayer(dir[0], dir[1]); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [started, gameOver, movePlayer]);

  // Swipe gesture support
  useEffect(() => {
    if (!started || gameOver) return;
    const el = gameAreaRef.current;
    if (!el) return;
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      touchRef.current = { x: t.clientX, y: t.clientY };
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!touchRef.current) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchRef.current.x;
      const dy = t.clientY - touchRef.current.y;
      touchRef.current = null;
      const absDx = Math.abs(dx), absDy = Math.abs(dy);
      if (Math.max(absDx, absDy) < 20) return;
      if (absDx > absDy) movePlayer(dx > 0 ? 1 : -1, 0);
      else movePlayer(0, dy > 0 ? 1 : -1);
    };
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
    };
  }, [started, gameOver, movePlayer]);

  // Ghost movement
  useEffect(() => {
    if (!started || gameOver) return;
    const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    const ghostSpeed = Math.max(200, 600 / difficulty.speedMultiplier);
    const chaseProbability = Math.min(0.85, 0.25 + difficulty.index * 0.2);
    const interval = setInterval(() => {
      setGhosts(prev => prev.map(g => {
        const options = dirs.filter(([dx, dy]) => canMove(g.x + dx, g.y + dy));
        if (options.length === 0) return g;
        if (poweredRef.current) {
          // Run away from player when powered
          const sorted = [...options].sort((a, b) => {
            const da = Math.abs(g.x + a[0] - pRef.current.x) + Math.abs(g.y + a[1] - pRef.current.y);
            const db = Math.abs(g.x + b[0] - pRef.current.x) + Math.abs(g.y + b[1] - pRef.current.y);
            return db - da; // reverse: move away
          });
          const pick = Math.random() < 0.6 ? sorted[0] : options[Math.floor(Math.random() * options.length)];
          return { ...g, x: g.x + pick[0], y: g.y + pick[1] };
        }
        const sorted = [...options].sort((a, b) => {
          const da = Math.abs(g.x + a[0] - pRef.current.x) + Math.abs(g.y + a[1] - pRef.current.y);
          const db = Math.abs(g.x + b[0] - pRef.current.x) + Math.abs(g.y + b[1] - pRef.current.y);
          return da - db;
        });
        const pick = Math.random() < chaseProbability ? sorted[0] : options[Math.floor(Math.random() * options.length)];
        return { ...g, x: g.x + pick[0], y: g.y + pick[1] };
      }));
    }, ghostSpeed);
    return () => clearInterval(interval);
  }, [started, gameOver, difficulty.speedMultiplier, difficulty.index, canMove]);

  // Collision detection
  useEffect(() => {
    if (gameOver) return;
    const hitGhostIdx = ghosts.findIndex(g => g.x === px && g.y === py);
    if (hitGhostIdx === -1) return;

    if (powered) {
      // Eat the ghost — respawn it at a corner
      const respawnPoints = [
        { x: 1, y: 1 }, { x: COLS - 2, y: 1 },
        { x: 1, y: ROWS - 2 }, { x: COLS - 2, y: ROWS - 2 },
      ];
      const respawn = respawnPoints[hitGhostIdx % respawnPoints.length];
      setGhosts(prev => prev.map((g, i) => i === hitGhostIdx ? { ...g, x: respawn.x, y: respawn.y } : g));
      setGhostsEaten(e => e + 1);
      setScore(s => s + 200);
      playCoin();
    } else {
      playHit();
      if (lives <= 1) { setGameOver(true); setLives(0); }
      else {
        setLives(l => l - 1);
        pRef.current = { x: currentLevel.playerStart.x, y: currentLevel.playerStart.y };
        setPx(currentLevel.playerStart.x);
        setPy(currentLevel.playerStart.y);
      }
    }
  }, [ghosts, px, py, lives, gameOver, powered, COLS, ROWS, currentLevel.playerStart]);

  // Win detection
  const [wonLevel, setWonLevel] = useState(false);
  useEffect(() => {
    if (dots.size === 0 && started && !gameOver && !wonLevel) {
      playVictory();
      setScore(s => s + 500 + (level * 500));
      setWonLevel(true);
      if (level === 0) {
        setLevelUnlocked(1);
      }
      setGameOver(true);
    }
  }, [dots, started, gameOver, wonLevel, level]);

  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      if (!wonLevel) playGameOver();
      onGameOver(score, Math.round((Date.now() - startRef.current) / 1000), wonLevel);
    }
  }, [gameOver, score, onGameOver, wonLevel]);

  const startLevel = (lvl: number) => {
    const lv = LEVELS[lvl];
    savedRef.current = false;
    startRef.current = Date.now();
    setLevel(lvl);
    setPx(lv.playerStart.x); setPy(lv.playerStart.y);
    pRef.current = { x: lv.playerStart.x, y: lv.playerStart.y };
    setDots(initDots(lv.grid));
    setScore(0); setLives(3); setGameOver(false); setWonLevel(false); setStarted(true);
    setGhosts([...lv.ghosts]);
    setPowered(false);
    setGhostsEaten(0);
    if (poweredTimerRef.current) clearTimeout(poweredTimerRef.current);
  };

  const restart = () => startLevel(level);

  useSpaceStart(restart, !started);

  if (gameOver) return <GameOverScreen gameId={gameId || 'pacman'} score={score} isWin={wonLevel} skipSave onRestart={restart} onNext={wonLevel && level === 0 ? () => startLevel(1) : undefined} nextLabel="NEXT: THE MAZE" statLine={`Level ${level + 1} · ${ghostsEaten} ghosts eaten`} />;

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8 flex flex-col items-center justify-center h-full">
        <p className="text-[11rem] leading-none animate-float">😋</p>
        <p className="font-display text-4xl text-foreground">CHOMPER</p>
        <p className="text-sm text-muted-foreground">Eat all the dots, avoid the ghosts. Swipe, tap arrows, or use WASD.</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />

        <div className="flex flex-col gap-2 w-full max-w-xs">
          <button
            onClick={() => startLevel(0)}
            className="rounded-lg bg-neon-yellow px-6 py-2.5 font-display text-sm text-background tracking-wider hover:opacity-90"
          >
            LEVEL 1 — CLASSIC
          </button>
          <button
            onClick={() => levelUnlocked >= 1 && startLevel(1)}
            disabled={levelUnlocked < 1}
            className={`rounded-lg px-6 py-2.5 font-display text-sm tracking-wider transition-all ${
              levelUnlocked >= 1
                ? "bg-primary text-primary-foreground hover:opacity-90"
                : "bg-muted text-muted-foreground cursor-not-allowed opacity-50"
            }`}
          >
            {levelUnlocked >= 1 ? "LEVEL 2 — THE MAZE 🔓" : "LEVEL 2 — BEAT LVL 1 TO UNLOCK 🔒"}
          </button>
        </div>

        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">
          ⚡ Ghosts get smarter and faster as you score!
          {levelUnlocked >= 1 && " 🔮 Level 2 has power pellets — eat ghosts!"}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="flex items-center gap-1">
          {"❤️".repeat(lives)}
          {powered && <span className="ml-1 animate-pulse text-xs">⚡</span>}
        </span>
        <span className="font-display text-xs text-muted-foreground">
          LVL {level + 1}
        </span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center p-1" ref={gameAreaRef}>
        <div
          className={`grid rounded-lg overflow-hidden transition-all duration-300 ${powered ? "ring-2 ring-primary/60" : ""}`}
          style={{
            gridTemplateColumns: `repeat(${COLS},1fr)`,
            gridTemplateRows: `repeat(${ROWS},1fr)`,
            aspectRatio: `${COLS}/${ROWS}`,
            height: '100%',
            maxWidth: '100%',
          }}
        >
          {grid.map((row, y) => row.split("").map((cell, x) => {
            const isPlayer = px === x && py === y;
            const ghost = ghosts.find(g => g.x === x && g.y === y);
            const isDot = dots.has(`${x},${y}`);
            const isPowerPellet = powerPellets.has(`${x},${y}`) && isDot;
            return (
              <div
                key={`${x}-${y}`}
                className={`flex items-center justify-center text-xs sm:text-lg ${
                  cell === "#" ? "bg-primary/20" : "bg-muted/10"
                }`}
              >
                {isPlayer ? (
                  <span className="leading-none">🤪</span>
                ) : ghost ? (
                  <span className={`leading-none ${powered ? "opacity-50" : ""}`}>
                    {powered ? "😨" : "👻"}
                  </span>
                ) : isPowerPellet ? (
                  <span className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 rounded-full bg-primary animate-pulse" />
                ) : isDot ? (
                  <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-neon-yellow" />
                ) : ""}
              </div>
            );
          }))}
        </div>
      </div>
      {!gameOver && (
        <div className="grid grid-cols-3 gap-1 max-w-[220px] mx-auto flex-shrink-0">
          <div /><button onClick={() => movePlayer(0, -1)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↑</button><div />
          <button onClick={() => movePlayer(-1, 0)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">←</button>
          <button onClick={() => movePlayer(0, 1)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↓</button>
          <button onClick={() => movePlayer(1, 0)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">→</button>
        </div>
      )}
      {gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-3 flex-shrink-0 py-2">
          <p className={`font-display text-xl ${wonLevel ? "text-neon-green" : "text-destructive"}`}>
            {wonLevel ? (level === 0 ? "LEVEL 1 COMPLETE!" : "THE MAZE CONQUERED!") : "GAME OVER"}
          </p>
          <p className="text-muted-foreground text-sm">
            Score: <span className="text-neon-yellow font-display">{score}</span>
            {ghostsEaten > 0 && <span className="ml-2">👻×{ghostsEaten} eaten</span>}
          </p>
          <div className="flex gap-2 justify-center">
            <button onClick={restart} className="rounded-lg bg-primary px-5 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">
              RETRY
            </button>
            {wonLevel && level === 0 && (
              <button
                onClick={() => startLevel(1)}
                className="rounded-lg bg-neon-yellow px-5 py-2 font-display text-sm text-background tracking-wider hover:opacity-90 animate-pulse"
              >
                NEXT: THE MAZE →
              </button>
            )}
            {wonLevel && level === 1 && (
              <button
                onClick={() => startLevel(0)}
                className="rounded-lg bg-secondary px-5 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90"
              >
                BACK TO LVL 1
              </button>
            )}
          </div>
        </motion.div>
      )}
    </div>
  );
}
