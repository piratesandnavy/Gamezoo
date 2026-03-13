import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Circle } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playScore, playShoot } from "@/lib/game-sounds";

interface Enemy {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  emoji: string;
  speed: number;
}

interface Bullet {
  id: number;
  x: number;
  y: number;
}

const ENEMY_TYPES = [
  { emoji: "🛸", hp: 1, speed: 1.5 },
  { emoji: "👾", hp: 2, speed: 1 },
  { emoji: "🚀", hp: 3, speed: 2 },
  { emoji: "☄️", hp: 1, speed: 3 },
];

export default function SkyWarriorsGame({ gameId, onGameOver }: GameComponentProps) {
  const startTimeRef = useRef<number>(0);
  const [score, setScore] = useState(0);
  const [playerX, setPlayerX] = useState(50);
  const playerXRef = useRef(50);
  const [enemies, setEnemies] = useState<Enemy[]>([]);
  const [bullets, setBullets] = useState<Bullet[]>([]);
  const [hp, setHp] = useState(5);
  const [gameOver, setGameOver] = useState(false);
  const [started, setStarted] = useState(false);
  const [wave, setWave] = useState(1);
  const idRef = useRef(0);
  const frameRef = useRef<number>();
  const gameOverRef = useRef(false);
  const lastShootRef = useRef(0);
  const lastSpawnRef = useRef(0);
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
    playScore(); setScore(0);
    setPlayerX(50);
    playerXRef.current = 50;
    setEnemies([]);
    setBullets([]);
    setHp(5);
    setGameOver(false);
    setWave(1);
    gameOverRef.current = false;
    startTimeRef.current = Date.now();
    setStarted(true);
  };

  const shoot = useCallback(() => {
    const now = Date.now();
    if (now - lastShootRef.current < 200) return;
    lastShootRef.current = now;
    setBullets(prev => [...prev, { id: idRef.current++, x: playerXRef.current, y: 85 }]);
  }, []);

  const shootRef = useRef(shoot);
  shootRef.current = shoot;

  const keysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!started || gameOver) return;
    const onDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.key);
      if (e.key === " " || e.key === "ArrowUp") { e.preventDefault(); shoot(); }
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key);
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      keysRef.current.clear();
    };
  }, [started, gameOver, shoot]);

  useEffect(() => {
    if (!started || gameOver) return;
    let lastTime = performance.now();

    const loop = (now: number) => {
      if (gameOverRef.current) return;
      const dt = Math.min(now - lastTime, 50) / 16.67; // normalize to ~60fps
      lastTime = now;

      // Continuous movement from held keys (ref-based for smoothness)
      const keys = keysRef.current;
      const speed = 3.5 * dt;
      if (keys.has("ArrowLeft") || keys.has("a")) {
        playerXRef.current = Math.max(5, playerXRef.current - speed);
      }
      if (keys.has("ArrowRight") || keys.has("d")) {
        playerXRef.current = Math.min(95, playerXRef.current + speed);
      }
      setPlayerX(playerXRef.current);

      // Auto-fire when Space or ArrowUp is held
      if (keys.has(" ") || keys.has("ArrowUp")) shootRef.current();

      // Spawn enemies
      if (now - lastSpawnRef.current > Math.max(500, 1200 - wave * 50)) {
        lastSpawnRef.current = now;
        const type = ENEMY_TYPES[Math.floor(Math.random() * ENEMY_TYPES.length)];
        setEnemies(prev => [...prev, {
          id: idRef.current++,
          x: 10 + Math.random() * 80,
          y: -5,
          hp: type.hp,
          maxHp: type.hp,
          emoji: type.emoji,
          speed: type.speed + wave * 0.1,
        }]);
      }

      // Move bullets
      setBullets(prev => prev.map(b => ({ ...b, y: b.y - 3 })).filter(b => b.y > -5));

      // Move enemies
      setEnemies(prev => {
        const updated = prev.map(e => ({ ...e, y: e.y + e.speed * 0.3 }));
        // Check if any enemy reached bottom
        const reached = updated.filter(e => e.y >= 95);
        if (reached.length > 0) {
          setHp(h => {
            const newHp = h - reached.length;
            if (newHp <= 0) {
              gameOverRef.current = true;
              playGameOver(); setGameOver(true);
            }
            return Math.max(0, newHp);
          });
        }
        return updated.filter(e => e.y < 95);
      });

      // Bullet-enemy collision
      setBullets(prevBullets => {
        const hitBulletIds = new Set<number>();
        setEnemies(prevEnemies => {
          const updated = prevEnemies.map(e => {
            const hit = prevBullets.find(b => !hitBulletIds.has(b.id) && Math.abs(b.x - e.x) < 8 && Math.abs(b.y - e.y) < 8);
            if (hit) {
              hitBulletIds.add(hit.id);
              return { ...e, hp: e.hp - 1 };
            }
            return e;
          });
          const killed = updated.filter(e => e.hp <= 0);
          if (killed.length > 0) {
            playScore(); setScore(s => s + killed.reduce((acc, e) => acc + e.maxHp * 15, 0));
          }
          return updated.filter(e => e.hp > 0);
        });
        return prevBullets.filter(b => !hitBulletIds.has(b.id));
      });

      // Wave progression
      playScore(); setScore(s => {
        if (s > 0 && s % 200 === 0) setWave(w => w + 1);
        return s;
      });

      frameRef.current = requestAnimationFrame(loop);
    };

    frameRef.current = requestAnimationFrame(loop);
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current); };
  }, [started, gameOver, wave]);

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🛩️</p>
        <p className="font-display text-4xl text-foreground">SKY WARRIORS</p>
        <p className="text-sm text-muted-foreground">Defend the skies! ← → to move, SPACE to shoot. Tap to shoot on mobile.</p>
        <button onClick={restart} className="rounded-lg bg-accent px-6 py-2 font-display text-sm text-accent-foreground tracking-wider hover:bg-accent/90 glow-purple">
          LAUNCH
        </button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Earn points per wave cleared, 💎 gems based on your score, and streak bonuses. High scorers unlock rare collectibles!</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 border border-accent/30 px-4 py-2 text-sm">
        <span>❤️ {"♥".repeat(hp)}</span>
        <span className="font-display text-accent">WAVE {wave}</span>
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>

      <div
        className="relative mx-auto overflow-hidden rounded-xl bg-muted/10 border border-accent/20"
        style={{ width: 300, height: 400 }}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const clickX = ((e.clientX - rect.left) / rect.width) * 100;
          setPlayerX(clickX);
          shoot();
        }}
      >
        {/* Bullets */}
        {bullets.map(b => (
          <div key={b.id} className="absolute w-1 h-3 bg-neon-yellow rounded-full" style={{ left: `${b.x}%`, top: `${b.y}%`, transform: "translateX(-50%)" }} />
        ))}

        {/* Enemies */}
        {enemies.map(e => (
          <div key={e.id} className="absolute text-xl" style={{ left: `${e.x}%`, top: `${e.y}%`, transform: "translate(-50%, -50%)" }}>
            {e.emoji}
          </div>
        ))}

        {/* Player */}
        <motion.div
          animate={{ left: `${playerX}%` }}
          transition={{ type: "spring", stiffness: 400, damping: 25 }}
          className="absolute text-2xl"
          style={{ bottom: 10, transform: "translateX(-50%)" }}
        >
          ✈️
        </motion.div>
      </div>

      {!gameOver && (
        <div className="flex items-center justify-between px-4 py-2">
          <button
            className="touch-none w-12 h-12 md:w-14 md:h-14 rounded-full bg-muted/60 border border-accent/30 flex items-center justify-center active:bg-accent/30"
            onPointerDown={() => keysRef.current.add("ArrowLeft")}
            onPointerUp={() => keysRef.current.delete("ArrowLeft")}
            onPointerLeave={() => keysRef.current.delete("ArrowLeft")}
          ><ChevronLeft className="w-5 h-5 text-foreground" /></button>
          <button
            className="touch-none w-14 h-14 md:w-16 md:h-16 rounded-full bg-destructive/60 border border-destructive/30 flex items-center justify-center active:bg-destructive/40"
            onPointerDown={() => { keysRef.current.add(" "); }}
            onPointerUp={() => keysRef.current.delete(" ")}
            onPointerLeave={() => keysRef.current.delete(" ")}
          ><Circle className="w-5 h-5 text-foreground fill-foreground" /></button>
          <button
            className="touch-none w-12 h-12 md:w-14 md:h-14 rounded-full bg-muted/60 border border-accent/30 flex items-center justify-center active:bg-accent/30"
            onPointerDown={() => keysRef.current.add("ArrowRight")}
            onPointerUp={() => keysRef.current.delete("ArrowRight")}
            onPointerLeave={() => keysRef.current.delete("ArrowRight")}
          ><ChevronRight className="w-5 h-5 text-foreground" /></button>
        </div>
      )}

      {gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-3">
          <p className="font-display text-xl text-destructive">DEFEATED!</p>
          <p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span> | Waves: {wave}</p>
          <button onClick={restart} className="rounded-lg bg-accent px-6 py-2 font-display text-sm text-accent-foreground tracking-wider hover:bg-accent/90">
            FLY AGAIN
          </button>
        </motion.div>
      )}
    </div>
  );
}
