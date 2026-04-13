import { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playLevelUp, playScore } from "@/lib/game-sounds";

const GRID_SIZE = 8;
const TILE_TYPES = {
  FLOOR: "floor",
  WALL: "wall",
  PLAYER: "player",
  MONSTER: "monster",
  TREASURE: "treasure",
  EXIT: "exit",
} as const;

type Tile = typeof TILE_TYPES[keyof typeof TILE_TYPES];

interface Monster {
  x: number; y: number; hp: number; maxHp: number; name: string; emoji: string; atk: number;
}

const MONSTER_POOL = [
  { name: "Slime", emoji: "🟢", hp: 2, atk: 1 },
  { name: "Goblin", emoji: "👺", hp: 3, atk: 2 },
  { name: "Skeleton", emoji: "💀", hp: 4, atk: 2 },
  { name: "Oni", emoji: "👹", hp: 5, atk: 3 },
  { name: "Dragon", emoji: "🐲", hp: 8, atk: 4 },
];

function generateLevel(level: number) {
  const grid: Tile[][] = Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => Math.random() < 0.2 ? "wall" : "floor")
  );

  grid[0][0] = "floor";
  grid[GRID_SIZE - 1][GRID_SIZE - 1] = "exit";

  const monsters: Monster[] = [];
  const monsterCount = Math.min(2 + level, 5);
  for (let i = 0; i < monsterCount; i++) {
    let x: number, y: number;
    do {
      x = Math.floor(Math.random() * GRID_SIZE);
      y = Math.floor(Math.random() * GRID_SIZE);
    } while (grid[y][x] !== "floor" || (x === 0 && y === 0) || monsters.some(m => m.x === x && m.y === y));

    const pool = MONSTER_POOL[Math.min(Math.floor(Math.random() * (1 + level)), MONSTER_POOL.length - 1)];
    monsters.push({ x, y, hp: pool.hp, maxHp: pool.hp, name: pool.name, emoji: pool.emoji, atk: pool.atk });
  }

  // Add treasures
  const treasureCount = Math.floor(Math.random() * 2) + 1;
  for (let i = 0; i < treasureCount; i++) {
    let x: number, y: number;
    do {
      x = Math.floor(Math.random() * GRID_SIZE);
      y = Math.floor(Math.random() * GRID_SIZE);
    } while (grid[y][x] !== "floor" || (x === 0 && y === 0) || monsters.some(m => m.x === x && m.y === y));
    grid[y][x] = "treasure";
  }

  return { grid, monsters };
}

export default function PixelDungeonGame({ gameId, onGameOver }: GameComponentProps) {
  const startTimeRef = useRef<number>(Date.now());
  const [started, setStarted] = useState(false);
  const [level, setLevel] = useState(1);
  const [playerPos, setPlayerPos] = useState({ x: 0, y: 0 });
  const [playerHp, setPlayerHp] = useState(10);
  const [playerMaxHp] = useState(10);
  const [playerAtk] = useState(3);
  const [score, setScore] = useState(0);
  const [grid, setGrid] = useState<Tile[][]>([]);
  const [monsters, setMonsters] = useState<Monster[]>([]);
  const [log, setLog] = useState<string[]>(["Welcome to Pixel Dungeon! Use arrow keys or WASD to move."]);
  const [gameOver, setGameOver] = useState(false);
  const savedRef = useRef(false);

  // Save session on game over
  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      const duration = Math.round((Date.now() - startTimeRef.current) / 1000);
      onGameOver(score, duration);
    }
  }, [gameOver, score, onGameOver]);

  const initLevel = useCallback((lvl: number) => {
    const { grid: newGrid, monsters: newMonsters } = generateLevel(lvl);
    setGrid(newGrid);
    setMonsters(newMonsters);
    setPlayerPos({ x: 0, y: 0 });
  }, []);

  useEffect(() => { if (started) initLevel(level); }, [level, initLevel, started]);

  const addLog = (msg: string) => setLog(prev => [msg, ...prev].slice(0, 5));

  const handleMove = useCallback((dx: number, dy: number) => {
    if (gameOver) return;
    const nx = playerPos.x + dx;
    const ny = playerPos.y + dy;
    if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) return;
    if (grid[ny]?.[nx] === "wall") return;

    // Check monster collision
    const monsterIdx = monsters.findIndex(m => m.x === nx && m.y === ny && m.hp > 0);
    if (monsterIdx !== -1) {
      const m = { ...monsters[monsterIdx] };
      m.hp -= playerAtk;
      addLog(`⚔️ You hit ${m.name} for ${playerAtk} dmg!`);

      if (m.hp <= 0) {
        addLog(`💥 ${m.name} defeated! +${m.maxHp * 10} pts`);
        playScore(); setScore(s => s + m.maxHp * 10);
        const newMonsters = [...monsters];
        newMonsters.splice(monsterIdx, 1);
        setMonsters(newMonsters);
      } else {
        const newMonsters = [...monsters];
        newMonsters[monsterIdx] = m;
        setMonsters(newMonsters);
        // Monster attacks back
        const newHp = playerHp - m.atk;
        setPlayerHp(newHp);
        addLog(`${m.emoji} ${m.name} hits you for ${m.atk} dmg!`);
        if (newHp <= 0) {
          playGameOver(); setGameOver(true);
          addLog("💀 You died! Game Over.");
        }
      }
      return;
    }

    // Move player
    setPlayerPos({ x: nx, y: ny });

    // Check treasure
    if (grid[ny][nx] === "treasure") {
      const pts = 50 + level * 10;
      playScore(); setScore(s => s + pts);
      addLog(`💰 Found treasure! +${pts} pts`);
      const newGrid = grid.map(r => [...r]);
      newGrid[ny][nx] = "floor";
      setGrid(newGrid);
    }

    // Check exit
    if (grid[ny][nx] === "exit") {
      addLog(`🚪 Level ${level} complete! Descending deeper...`);
      setLevel(l => l + 1);
      playScore(); setScore(s => s + 100);
    }
  }, [playerPos, grid, monsters, playerHp, playerAtk, gameOver, level]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const map: Record<string, [number, number]> = {
        ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
        w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
      };
      const dir = map[e.key];
      if (dir) { e.preventDefault(); handleMove(dir[0], dir[1]); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleMove]);

  const restart = () => {
    savedRef.current = false;
    startTimeRef.current = Date.now();
    setStarted(true);
    setLevel(1);
    setPlayerHp(10);
    setScore(0);
    setGameOver(false);
    setLog(["New adventure begins!"]);
    initLevel(1);
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">⚔️</p>
        <p className="font-display text-4xl text-foreground">PIXEL DUNGEON</p>
        <p className="text-sm text-muted-foreground">Explore dungeons, slay monsters, and collect treasure. Arrow keys or WASD to move.</p>
        <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">
          ENTER DUNGEON
        </button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Earn points for defeating monsters, 💎 gems based on your score, and streak bonuses. Clear deeper levels for bigger rewards!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full gap-2">
      {/* HUD */}
      <div className="shrink-0 flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm">
        <span className="font-display text-primary">LVL {level}</span>
        <span>❤️ {playerHp}/{playerMaxHp}</span>
        <span>⚔️ ATK {playerAtk}</span>
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>

      {/* Grid */}
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <div className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, 1fr)`, width: '100%', maxWidth: '100%', aspectRatio: '1/1' }}>
          {grid.map((row, y) =>
            row.map((tile, x) => {
              const isPlayer = playerPos.x === x && playerPos.y === y;
              const monster = monsters.find(m => m.x === x && m.y === y && m.hp > 0);

              return (
                <div
                  key={`${x}-${y}`}
                  className={`aspect-square flex items-center justify-center rounded text-lg sm:text-xl transition-colors ${
                    tile === "wall" ? "bg-muted-foreground/20" :
                    tile === "exit" ? "bg-neon-green/20 border border-neon-green/40" :
                    "bg-muted/30"
                  }`}
                >
                  {isPlayer ? (
                    <motion.span animate={{ scale: [1, 1.1, 1] }} transition={{ repeat: Infinity, duration: 1 }}>🧙</motion.span>
                  ) : monster ? (
                    <span title={`${monster.name} HP:${monster.hp}`}>{monster.emoji}</span>
                  ) : tile === "treasure" ? "💎" : tile === "exit" ? "🚪" : tile === "wall" ? "🧱" : ""}
                </div>
              );
            })
          )}
        </div>
      </div>

      {(() => {
        const controls = (
          <div className="shrink-0 grid grid-cols-3 gap-1 max-w-[220px] mx-auto">
            <div />
            <button onClick={() => handleMove(0, -1)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↑</button>
            <div />
            <button onClick={() => handleMove(-1, 0)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">←</button>
            <button onClick={() => handleMove(0, 1)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↓</button>
            <button onClick={() => handleMove(1, 0)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">→</button>
          </div>
        );
        return controls;
      })()}

      {/* Log */}
      <div className="shrink-0 rounded-lg bg-muted/30 neon-border p-3 space-y-1 max-h-28 overflow-y-auto">
        {log.map((msg, i) => (
          <p key={i} className={`text-xs ${i === 0 ? "text-foreground" : "text-muted-foreground"}`}>{msg}</p>
        ))}
      </div>

      {gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="shrink-0 text-center space-y-3">
          <p className="font-display text-xl text-destructive">GAME OVER</p>
          <p className="text-muted-foreground">Final Score: <span className="text-neon-yellow font-display">{score}</span></p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">
            TRY AGAIN
          </button>
        </motion.div>
      )}
    </div>
  );
}
