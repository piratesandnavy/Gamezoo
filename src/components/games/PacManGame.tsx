import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import GameOverScreen from "@/components/games/GameOverScreen";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";

const GRID = [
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
const ROWS = GRID.length, COLS = GRID[0].length;

interface Ghost { x: number; y: number; dir: number; }

function initDots() {
  const dots = new Set<string>();
  GRID.forEach((r, y) => r.split("").forEach((c, x) => { if (c === ".") dots.add(`${x},${y}`); }));
  return dots;
}

// Web Audio API sound effects
function playEatSound() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "sine";
    osc.frequency.setValueAtTime(600, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.08);
    setTimeout(() => ctx.close(), 200);
  } catch {}
}

function playHitSound() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = "square";
    osc.frequency.setValueAtTime(300, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.3);
    setTimeout(() => ctx.close(), 500);
  } catch {}
}

function playGameOverSound() {
  try {
    const ctx = new AudioContext();
    const notes = [400, 350, 300, 200];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.15);
      gain.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.15 + 0.14);
      osc.start(ctx.currentTime + i * 0.15);
      osc.stop(ctx.currentTime + i * 0.15 + 0.15);
    });
    setTimeout(() => ctx.close(), 1000);
  } catch {}
}

export default function PacManGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const [px, setPx] = useState(1); const [py, setPy] = useState(1);
  const [dots, setDots] = useState(() => initDots());
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [gameOver, setGameOver] = useState(false);
  const [ghosts, setGhosts] = useState<Ghost[]>([
    {x:8,y:1,dir:0},{x:1,y:8,dir:1},{x:8,y:8,dir:2},
  ]);
  const pRef = useRef({x:1,y:1});
  const ghostsRef = useRef(ghosts);
  ghostsRef.current = ghosts;

  const difficulty = useDifficulty(score, baseDifficulty);

  const canMove = (x: number, y: number) => x >= 0 && x < COLS && y >= 0 && y < ROWS && GRID[y][x] !== "#";

  const movePlayer = useCallback((dx: number, dy: number) => {
    if (gameOver) return;
    const nx = pRef.current.x + dx, ny = pRef.current.y + dy;
    if (!canMove(nx, ny)) return;
    pRef.current = {x: nx, y: ny};
    setPx(nx); setPy(ny);
    const key = `${nx},${ny}`;
    setDots(prev => {
      if (prev.has(key)) {
        const n = new Set(prev);
        n.delete(key);
        setScore(s => s + 10);
        playEatSound();
        return n;
      }
      return prev;
    });
  }, [gameOver]);

  useEffect(() => {
    if (!started || gameOver) return;
    const handler = (e: KeyboardEvent) => {
      const map: Record<string,[number,number]> = {ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]};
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
      if (Math.max(absDx, absDy) < 20) return; // too short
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

  // Ghost movement — speed and aggression scale with difficulty
  useEffect(() => {
    if (!started || gameOver) return;
    const dirs = [[0,-1],[0,1],[-1,0],[1,0]];
    const ghostSpeed = Math.max(200, 600 / difficulty.speedMultiplier);
    const chaseProbability = Math.min(0.85, 0.25 + difficulty.index * 0.2);
    const interval = setInterval(() => {
      setGhosts(prev => prev.map(g => {
        const options = dirs.filter(([dx,dy]) => canMove(g.x+dx, g.y+dy));
        if (options.length === 0) return g;
        const sorted = [...options].sort((a,b) => {
          const da = Math.abs(g.x+a[0]-pRef.current.x)+Math.abs(g.y+a[1]-pRef.current.y);
          const db = Math.abs(g.x+b[0]-pRef.current.x)+Math.abs(g.y+b[1]-pRef.current.y);
          return da - db;
        });
        const pick = Math.random() < chaseProbability ? sorted[0] : options[Math.floor(Math.random()*options.length)];
        return {...g, x: g.x+pick[0], y: g.y+pick[1]};
      }));
    }, ghostSpeed);
    return () => clearInterval(interval);
  }, [started, gameOver, difficulty.speedMultiplier, difficulty.index]);

  useEffect(() => {
    if (gameOver) return;
    const hit = ghosts.some(g => g.x === px && g.y === py);
    if (hit) {
      playHitSound();
      if (lives <= 1) { setGameOver(true); setLives(0); }
      else { setLives(l => l - 1); pRef.current = {x:1,y:1}; setPx(1); setPy(1); }
    }
  }, [ghosts, px, py, lives, gameOver]);

  useEffect(() => {
    if (dots.size === 0 && started && !gameOver) {
      setScore(s => s + 500);
      setGameOver(true);
    }
  }, [dots, started, gameOver]);

  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      playGameOverSound();
      onGameOver(score, Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [gameOver, score, onGameOver]);

  const restart = () => {
    savedRef.current = false; startRef.current = Date.now();
    setPx(1); setPy(1); pRef.current = {x:1,y:1};
    setDots(initDots()); setScore(0); setLives(3); setGameOver(false); setStarted(true);
    setGhosts([{x:8,y:1,dir:0},{x:1,y:8,dir:1},{x:8,y:8,dir:2}]);
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8 flex flex-col items-center justify-center h-full">
        <p className="text-[11rem] leading-none animate-float">😋</p>
        <p className="font-display text-4xl text-foreground">CHOMPER</p>
        <p className="text-sm text-muted-foreground">Eat all the dots, avoid the ghosts. Swipe, tap arrows, or use WASD.</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-neon-yellow px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">CHOMP!</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Ghosts get smarter and faster as you score!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span>{"❤️".repeat(lives)}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center py-2">
        <div className="grid gap-px rounded-lg overflow-hidden w-full h-full" style={{gridTemplateColumns:`repeat(${COLS},1fr)`, gridTemplateRows:`repeat(${GRID.length},1fr)`, aspectRatio:`${COLS}/${GRID.length}`, maxHeight:'100%', maxWidth:'100%', margin:'0 auto'}}>
          {GRID.map((row, y) => row.split("").map((cell, x) => {
            const isPlayer = px === x && py === y;
            const ghost = ghosts.find(g => g.x === x && g.y === y);
            const isDot = dots.has(`${x},${y}`);
            return (
              <div key={`${x}-${y}`} className={`flex items-center justify-center ${cell === "#" ? "bg-primary/20" : "bg-muted/10"}`}>
                {isPlayer ? (
                  <span className="leading-none" style={{ fontSize: '80%' }}>🤪</span>
                ) : ghost ? (
                  <span className="leading-none" style={{ fontSize: '80%' }}>👻</span>
                ) : isDot ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-neon-yellow" />
                ) : ""}
              </div>
            );
          }))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 max-w-[160px] mx-auto flex-shrink-0">
        <div/><button onClick={() => movePlayer(0,-1)} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">↑</button><div/>
        <button onClick={() => movePlayer(-1,0)} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">←</button>
        <button onClick={() => movePlayer(0,1)} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">↓</button>
        <button onClick={() => movePlayer(1,0)} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">→</button>
      </div>
      {gameOver && (
        <GameOverScreen gameId="pacman" score={score} isWin={dots.size === 0} onRestart={restart} />
      )}
    </div>
  );
}
