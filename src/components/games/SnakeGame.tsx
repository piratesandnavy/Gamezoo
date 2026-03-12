import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import GameOverScreen from "@/components/games/GameOverScreen";
import { useDifficulty } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";

const SIZE = 15;

function randomFood(snake: {x:number;y:number}[]): {x:number;y:number} {
  let pos: {x:number;y:number};
  do { pos = {x: Math.floor(Math.random()*SIZE), y: Math.floor(Math.random()*SIZE)}; }
  while (snake.some(s => s.x === pos.x && s.y === pos.y));
  return pos;
}

export default function SnakeGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [snake, setSnake] = useState([{x:7,y:7}]);
  const [food, setFood] = useState({x:3,y:3});
  const [dir, setDir] = useState<{x:number;y:number}>({x:1,y:0});
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [baseSpeed] = useState(200);
  const [speedBonus, setSpeedBonus] = useState(0);
  const dirRef = useRef(dir);
  const snakeRef = useRef(snake);
  const foodRef = useRef(food);
  dirRef.current = dir; snakeRef.current = snake; foodRef.current = food;

  const difficulty = useDifficulty(score);
  // Effective speed: higher speedMultiplier = faster = lower interval
  const speed = Math.max(60, (baseSpeed - speedBonus) / difficulty.speedMultiplier);

  useEffect(() => {
    if (!started || gameOver) return;
    const handler = (e: KeyboardEvent) => {
      const d = dirRef.current;
      if ((e.key === "ArrowUp" || e.key === "w") && d.y !== 1) { e.preventDefault(); setDir({x:0,y:-1}); }
      else if ((e.key === "ArrowDown" || e.key === "s") && d.y !== -1) { e.preventDefault(); setDir({x:0,y:1}); }
      else if ((e.key === "ArrowLeft" || e.key === "a") && d.x !== 1) { e.preventDefault(); setDir({x:-1,y:0}); }
      else if ((e.key === "ArrowRight" || e.key === "d") && d.x !== -1) { e.preventDefault(); setDir({x:1,y:0}); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [started, gameOver]);

  useEffect(() => {
    if (!started || gameOver) return;
    const interval = setInterval(() => {
      const s = snakeRef.current;
      const d = dirRef.current;
      const head = {x: s[0].x + d.x, y: s[0].y + d.y};
      if (head.x < 0 || head.x >= SIZE || head.y < 0 || head.y >= SIZE || s.some(p => p.x === head.x && p.y === head.y)) {
        setGameOver(true); return;
      }
      const newSnake = [head, ...s];
      if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
        setScore(sc => sc + 10);
        setFood(randomFood(newSnake));
        setSpeedBonus(b => b + 3);
      } else {
        newSnake.pop();
      }
      setSnake(newSnake);
    }, speed);
    return () => clearInterval(interval);
  }, [started, gameOver, speed]);

  useEffect(() => {
    if (gameOver && !savedRef.current) { savedRef.current = true; onGameOver(score, Math.round((Date.now() - startRef.current) / 1000)); }
  }, [gameOver, score, onGameOver]);

  const restart = () => {
    savedRef.current = false; startRef.current = Date.now();
    const s = [{x:7,y:7}];
    setSnake(s); setFood(randomFood(s)); setDir({x:1,y:0}); setScore(0); setGameOver(false); setSpeedBonus(0); setStarted(true);
  };

  const changeDir = (d: {x:number;y:number}) => {
    if (d.x !== -dirRef.current.x || d.y !== -dirRef.current.y) setDir(d);
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🐍</p>
        <p className="font-display text-4xl text-foreground">PIXEL SNAKE</p>
        <p className="text-sm text-muted-foreground">Eat food, grow longer, don't crash. Arrow keys or WASD.</p>
        <button onClick={restart} className="rounded-lg bg-neon-green px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">SLITHER</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Starts easy, gets faster as you score!</p>
      </div>
    );
  }

  const snakeSet = new Set(snake.map(s => `${s.x},${s.y}`));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm">
        <span className="font-display text-neon-green">🐍 {snake.length}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div className="grid gap-px mx-auto rounded-lg overflow-hidden bg-border/10" style={{gridTemplateColumns:`repeat(${SIZE},1fr)`,maxWidth:320}}>
        {Array.from({length:SIZE},(_,y) => Array.from({length:SIZE},(_,x) => {
          const isHead = snake[0].x===x && snake[0].y===y;
          const isSnake = snakeSet.has(`${x},${y}`);
          const isFood = food.x===x && food.y===y;
          return <div key={`${x}-${y}`} className={`aspect-square ${isHead?"bg-neon-green":isSnake?"bg-neon-green/50":isFood?"bg-neon-yellow":"bg-muted/10"} rounded-sm`} />;
        }))}
      </div>
      <div className="grid grid-cols-3 gap-2 max-w-[160px] mx-auto md:hidden">
        <div/><button onClick={() => changeDir({x:0,y:-1})} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">↑</button><div/>
        <button onClick={() => changeDir({x:-1,y:0})} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">←</button>
        <button onClick={() => changeDir({x:0,y:1})} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">↓</button>
        <button onClick={() => changeDir({x:1,y:0})} className="rounded bg-muted p-2 text-center font-bold active:bg-primary/20">→</button>
      </div>
      {gameOver && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3">
          <p className="font-display text-xl text-destructive">GAME OVER</p>
          <p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span> · Length: {snake.length}</p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
