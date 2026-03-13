import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const LANES = 3;
const GAME_SPEED_START = 800;

interface Obstacle {
  id: number;
  lane: number;
  y: number;
  type: "car" | "barrier" | "oil";
}

const OBS_EMOJI: Record<string, string> = { car: "🚗", barrier: "🚧", oil: "🛢️" };

export default function NeonRacersGame({ gameId, onGameOver }: GameComponentProps) {
  const startTimeRef = useRef<number>(0);
  const [playerLane, setPlayerLane] = useState(1);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [score, setScore] = useState(0);
  const [speed, setSpeed] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [started, setStarted] = useState(false);
  const idRef = useRef(0);
  const frameRef = useRef<number>();
  const lastSpawnRef = useRef(0);
  const gameOverRef = useRef(false);
  const savedRef = useRef(false);

  // Save session on game over
  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      const duration = Math.round((Date.now() - startTimeRef.current) / 1000);
      onGameOver(score, duration);
    }
  }, [gameOver, score, onGameOver]);

  const restart = () => {
    savedRef.current = false;
    setPlayerLane(1);
    setObstacles([]);
    playScore(); setScore(0);
    setSpeed(0);
    setGameOver(false);
    gameOverRef.current = false;
    idRef.current = 0;
    lastSpawnRef.current = 0;
    startTimeRef.current = Date.now();
    setStarted(true);
  };

  const moveLane = useCallback((dir: number) => {
    if (gameOverRef.current) return;
    setPlayerLane(l => Math.max(0, Math.min(LANES - 1, l + dir)));
  }, []);

  useEffect(() => {
    if (!started || gameOver) return;

    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a") moveLane(-1);
      if (e.key === "ArrowRight" || e.key === "d") moveLane(1);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [started, gameOver, moveLane]);

  useEffect(() => {
    if (!started || gameOver) return;

    let lastTime = performance.now();
    const spawnInterval = () => Math.max(400, GAME_SPEED_START - score * 2);

    const loop = (now: number) => {
      if (gameOverRef.current) return;
      const dt = now - lastTime;
      lastTime = now;

      playScore(); setScore(s => s + 1);
      setSpeed(s => Math.min(s + 0.01, 15));

      // Spawn obstacles
      if (now - lastSpawnRef.current > spawnInterval()) {
        lastSpawnRef.current = now;
        const lane = Math.floor(Math.random() * LANES);
        const types: ("car" | "barrier" | "oil")[] = ["car", "barrier", "oil"];
        const type = types[Math.floor(Math.random() * types.length)];
        setObstacles(prev => [...prev, { id: idRef.current++, lane, y: 0, type }]);
      }

      // Move obstacles
      setObstacles(prev => {
        const moveAmount = (2 + score * 0.005) * (dt / 16);
        const updated = prev.map(o => ({ ...o, y: o.y + moveAmount })).filter(o => o.y < 110);
        return updated;
      });

      frameRef.current = requestAnimationFrame(loop);
    };

    frameRef.current = requestAnimationFrame(loop);
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current); };
  }, [started, gameOver, score]);

  // Collision check
  useEffect(() => {
    if (gameOverRef.current) return;
    const hit = obstacles.find(o => o.lane === playerLane && o.y >= 80 && o.y <= 100);
    if (hit) {
      gameOverRef.current = true;
      playGameOver(); setGameOver(true);
    }
  }, [obstacles, playerLane]);

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🏎️</p>
        <p className="font-display text-4xl text-foreground">NEON RACERS</p>
        <p className="text-sm text-muted-foreground">Dodge traffic in the neon city. Use ← → or A/D keys. Tap lanes on mobile.</p>
        <button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90 glow-magenta">
          START RACE
        </button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Earn points for distance traveled, 💎 gems based on your score, and streak bonuses. Survive longer for bigger rewards!</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* HUD */}
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border-magenta px-4 py-2 text-sm">
        <span className="font-display text-secondary">🏎️ SPEED {speed.toFixed(0)}</span>
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>

      {/* Track */}
      <div className="relative mx-auto overflow-hidden rounded-xl bg-muted/20 neon-border-magenta" style={{ width: 240, height: 360 }}>
        {/* Lane dividers */}
        {[1, 2].map(i => (
          <div key={i} className="absolute top-0 bottom-0 border-l border-dashed border-muted-foreground/20" style={{ left: `${(i / LANES) * 100}%` }} />
        ))}

        {/* Obstacles */}
        {obstacles.map(o => (
          <motion.div
            key={o.id}
            className="absolute text-2xl"
            style={{
              left: `${(o.lane / LANES) * 100 + 100 / LANES / 2}%`,
              top: `${o.y}%`,
              transform: "translate(-50%, -50%)",
            }}
          >
            {OBS_EMOJI[o.type]}
          </motion.div>
        ))}

        {/* Player */}
        <motion.div
          animate={{ left: `${(playerLane / LANES) * 100 + 100 / LANES / 2}%` }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
          className="absolute text-3xl"
          style={{ bottom: 20, transform: "translateX(-50%)" }}
        >
          🏎️
        </motion.div>

        {/* Touch zones (invisible, all sizes) */}
        <div className="absolute inset-0 grid grid-cols-2">
          <button className="opacity-0" onClick={() => moveLane(-1)} />
          <button className="opacity-0" onClick={() => moveLane(1)} />
        </div>
      </div>

      {/* Visible touch buttons */}
      {!gameOver && (
        <div className="flex items-center justify-center gap-8 py-2">
          <button
            className="touch-none w-14 h-14 md:w-16 md:h-16 rounded-full bg-muted/60 border border-secondary/30 flex items-center justify-center active:bg-secondary/30"
            onClick={() => moveLane(-1)}
          ><ChevronLeft className="w-6 h-6 text-foreground" /></button>
          <button
            className="touch-none w-14 h-14 md:w-16 md:h-16 rounded-full bg-muted/60 border border-secondary/30 flex items-center justify-center active:bg-secondary/30"
            onClick={() => moveLane(1)}
          ><ChevronRight className="w-6 h-6 text-foreground" /></button>
        </div>
      )}

      {gameOver && (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center space-y-3">
          <p className="font-display text-xl text-destructive">CRASHED!</p>
          <p className="text-muted-foreground">Distance: <span className="text-neon-yellow font-display">{score}</span></p>
          <button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">
            RACE AGAIN
          </button>
        </motion.div>
      )}
    </div>
  );
}
