import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { playJump, playHit, playScore, playSplash, playLoseLife, playGameOver, playVictory } from "@/lib/game-sounds";

const COLS = 9, ROWS = 11;
const LANE_TYPES = ["safe","road","road","road","road","water","water","water","water","water","goal"];

interface Obstacle { x: number; speed: number; emoji: string; }

function createLanes(speedMult: number) {
  return LANE_TYPES.map((type, y) => {
    if (type === "road") {
      const speed = (y % 2 === 0 ? 1 : -1) * (0.3 + Math.random() * 0.3) * speedMult;
      const count = 2 + Math.floor(Math.random() * 2);
      const obs: Obstacle[] = [];
      for (let i = 0; i < count; i++) obs.push({x: Math.floor(Math.random() * COLS), speed, emoji: ["🚗","🚙","🚕","🏎️"][Math.floor(Math.random()*4)]});
      return {type, obstacles: obs};
    }
    if (type === "water") {
      const speed = (y % 2 === 0 ? 0.25 : -0.25) * speedMult;
      const obs: Obstacle[] = [];
      for (let i = 0; i < 3; i++) obs.push({x: i * 3 + Math.random() * 2, speed, emoji: "🪵"});
      return {type, obstacles: obs};
    }
    return {type, obstacles: []};
  });
}

export default function FroggerGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [px, setPx] = useState(4);
  const [py, setPy] = useState(0);
  const [lanes] = useState(() => createLanes(0.6));
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [gameOver, setGameOver] = useState(false);
  const [maxRow, setMaxRow] = useState(0);
  const [, setTick] = useState(0);
  const pRef = useRef({x:4,y:0});

  const difficulty = useDifficulty(score, baseDifficulty);

  const move = useCallback((dx: number, dy: number) => {
    if (gameOver) return;
    const nx = Math.max(0, Math.min(COLS-1, pRef.current.x + dx));
    const ny = Math.max(0, Math.min(ROWS-1, pRef.current.y + dy));
    pRef.current = {x:nx, y:ny};
    setPx(nx); setPy(ny);
    playJump();
    if (ny > maxRow) { setMaxRow(ny); playScore(); setScore(s => s + 10); }
    if (ny === ROWS - 1) { playVictory(); setScore(s => s + 100); pRef.current = {x:4,y:0}; setPx(4); setPy(0); setMaxRow(0); }
  }, [gameOver, maxRow]);

  useEffect(() => {
    if (!started || gameOver) return;
    const handler = (e: KeyboardEvent) => {
      const map: Record<string,[number,number]> = {ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,1],s:[0,-1],a:[-1,0],d:[1,0]};
      const dir = map[e.key]; if (dir) { e.preventDefault(); move(dir[0], dir[1]); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [started, gameOver, move]);

  // Tesla steering wheel: scroll = move up/down, press = hop forward
  useTeslaInput({
    onUp: () => move(0, 1),
    onDown: () => move(0, -1),
    onLeft: () => move(-1, 0),
    onRight: () => move(1, 0),
    onConfirm: () => move(0, 1),
  }, started && !gameOver);

  // Animate obstacles — speed adjusts with difficulty
  useEffect(() => {
    if (!started || gameOver) return;
    const interval = setInterval(() => {
      const speedScale = difficulty.speedMultiplier;
      lanes.forEach(lane => {
        lane.obstacles.forEach(o => {
          o.x = (o.x + o.speed * 0.1 * speedScale + COLS) % COLS;
        });
      });
      const p = pRef.current;
      const lane = lanes[p.y];
      if (lane.type === "road") {
        const hit = lane.obstacles.some(o => Math.abs(Math.round(o.x) - p.x) < 1);
        if (hit) {
          playHit();
          if (lives <= 1) { playGameOver(); setGameOver(true); setLives(0); }
          else { playLoseLife(); setLives(l => l-1); pRef.current = {x:4,y:0}; setPx(4); setPy(0); }
        }
      }
      if (lane.type === "water") {
        const onLog = lane.obstacles.some(o => Math.abs(Math.round(o.x) - p.x) < 1.2);
        if (!onLog) {
          playSplash();
          if (lives <= 1) { playGameOver(); setGameOver(true); setLives(0); }
          else { playLoseLife(); setLives(l => l-1); pRef.current = {x:4,y:0}; setPx(4); setPy(0); }
        }
      }
      setTick(t => t+1);
    }, 100);
    return () => clearInterval(interval);
  }, [started, gameOver, lanes, lives, difficulty.speedMultiplier]);

  useEffect(() => {
    if (gameOver && !savedRef.current) { savedRef.current = true; onGameOver(score, Math.round((Date.now()-startRef.current)/1000)); }
  }, [gameOver, score, onGameOver]);

  const restart = () => {
    savedRef.current = false; startRef.current = Date.now();
    setPx(4); setPy(0); pRef.current = {x:4,y:0};
    setScore(0); setLives(3); setGameOver(false); setMaxRow(0); setStarted(true);
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🐸</p>
        <p className="font-display text-4xl text-foreground">ROAD HOPPER</p>
        <p className="text-sm text-muted-foreground">Cross busy roads and rivers to reach safety. Arrow keys to hop!</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-neon-green px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">HOP!</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Traffic speeds up as you score higher!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span>{"❤️".repeat(lives)}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <div className="grid gap-px rounded-lg overflow-hidden" style={{gridTemplateColumns:`repeat(${COLS},1fr)`,aspectRatio:'9/11',height:'100%',maxWidth:'100%'}}>
          {[...Array(ROWS)].map((_,ry) => {
            const y = ROWS - 1 - ry;
            const lane = lanes[y];
            return Array.from({length:COLS},(_,x) => {
              const isPlayer = px === x && py === y;
              const obs = lane.obstacles.find(o => Math.abs(Math.round(o.x) - x) < 0.6);
              const bg = lane.type === "road" ? "bg-muted-foreground/20" : lane.type === "water" ? "bg-primary/15" : lane.type === "goal" ? "bg-neon-green/20" : "bg-muted/10";
              return (
                <div key={`${x}-${y}`} className={`aspect-square flex items-center justify-center text-sm ${bg}`}>
                  {isPlayer ? "🐸" : obs ? obs.emoji : ""}
                </div>
              );
            });
          })}
        </div>
      </div>
      {(() => {
        const controls = (
          <div className="grid grid-cols-3 gap-1 max-w-[220px] mx-auto flex-shrink-0">
            <div/><button onClick={() => move(0,1)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↑</button><div/>
            <button onClick={() => move(-1,0)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">←</button>
            <button onClick={() => move(0,-1)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↓</button>
            <button onClick={() => move(1,0)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">→</button>
          </div>
        );
        return controls;
      })()}
      {gameOver && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3">
          <p className="font-display text-xl text-destructive">SPLAT!</p>
          <p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
