import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { playShoot, playCapture, playGameOver, playLevelUp } from "@/lib/game-sounds";

const COLS = 12, ROWS = 16;

interface Invader { x: number; y: number; alive: boolean; }
interface Bullet { x: number; y: number; }

function createWave(wave: number, enemyMult: number): Invader[] {
  const rows = Math.min(2 + Math.floor((wave * enemyMult) / 2), 5);
  const inv: Invader[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 1; c < COLS - 1; c++) inv.push({x: c, y: r + 1, alive: true});
  return inv;
}

export default function SpaceInvadersGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [px, setPx] = useState(6);
  const [bullets, setBullets] = useState<Bullet[]>([]);
  const [invaders, setInvaders] = useState<Invader[]>([]);
  const [invDir, setInvDir] = useState(1);
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const keysRef = useRef(new Set<string>());
  const pxRef = useRef(px);
  pxRef.current = px;

  const difficulty = useDifficulty(score, baseDifficulty);

  useEffect(() => {
    if (!started || gameOver) return;
    const kd = (e: KeyboardEvent) => { keysRef.current.add(e.key); if(["ArrowLeft","ArrowRight"," "].includes(e.key)) e.preventDefault(); };
    const ku = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    return () => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver]);

  // Tesla steering wheel: scroll = move ship, press = shoot
  useTeslaInput({
    onLeft: () => setPx(p => Math.max(0, p - 1)),
    onRight: () => setPx(p => Math.min(COLS - 1, p + 1)),
    onUp: () => setPx(p => Math.max(0, p - 1)),
    onDown: () => setPx(p => Math.min(COLS - 1, p + 1)),
    onConfirm: () => { playShoot(); setBullets(b => b.length < 3 ? [...b, { x: pxRef.current, y: ROWS - 2 }] : b); },
  }, started && !gameOver);

  // Player + bullet loop
  useEffect(() => {
    if (!started || gameOver) return;
    const interval = setInterval(() => {
      const keys = keysRef.current;
      if (keys.has("ArrowLeft") || keys.has("a")) setPx(p => Math.max(0, p - 1));
      if (keys.has("ArrowRight") || keys.has("d")) setPx(p => Math.min(COLS - 1, p + 1));
      if (keys.has(" ")) { keys.delete(" "); playShoot(); setBullets(b => b.length < 3 ? [...b, {x: pxRef.current, y: ROWS - 2}] : b); }
      setBullets(prev => prev.map(b => ({...b, y: b.y - 1})).filter(b => b.y >= 0));
    }, 100);
    return () => clearInterval(interval);
  }, [started, gameOver]);

  // Move invaders — speed scales with difficulty
  useEffect(() => {
    if (!started || gameOver) return;
    const baseSpeed = Math.max(200, 800 / difficulty.speedMultiplier - wave * 30);
    const interval = setInterval(() => {
      setInvaders(prev => {
        const alive = prev.filter(i => i.alive);
        if (alive.length === 0) return prev;
        const maxX = Math.max(...alive.map(i => i.x));
        const minX = Math.min(...alive.map(i => i.x));
        let dir = invDir;
        let moveDown = false;
        if (dir === 1 && maxX >= COLS - 1) { dir = -1; moveDown = true; }
        if (dir === -1 && minX <= 0) { dir = 1; moveDown = true; }
        if (moveDown) setInvDir(dir);
        return prev.map(i => i.alive ? {...i, x: i.x + dir, y: moveDown ? i.y + 1 : i.y} : i);
      });
    }, baseSpeed);
    return () => clearInterval(interval);
  }, [started, gameOver, wave, invDir, difficulty.speedMultiplier]);

  // Collision detection
  useEffect(() => {
    if (gameOver) return;
    setBullets(prev => {
      let newBullets = [...prev];
      setInvaders(invPrev => {
        const newInv = invPrev.map(i => ({...i}));
        newBullets = newBullets.filter(b => {
          const hit = newInv.findIndex(i => i.alive && i.x === b.x && i.y === b.y);
          if (hit !== -1) { newInv[hit].alive = false; playCapture(); setScore(s => s + 50); return false; }
          return true;
        });
        if (newInv.some(i => i.alive && i.y >= ROWS - 1)) { playGameOver(); setGameOver(true); }
        if (newInv.every(i => !i.alive)) {
          playLevelUp();
          setWave(w => w + 1);
          return createWave(wave + 1, difficulty.enemyMultiplier);
        }
        return newInv;
      });
      return newBullets;
    });
  }, [bullets, gameOver, wave, difficulty.enemyMultiplier]);

  useEffect(() => {
    if (gameOver && !savedRef.current) { savedRef.current = true; onGameOver(score, Math.round((Date.now() - startRef.current) / 1000)); }
  }, [gameOver, score, onGameOver]);

  const restart = () => {
    savedRef.current = false; startRef.current = Date.now();
    setPx(6); setBullets([]); setInvaders(createWave(1, 0.5)); setInvDir(1); setScore(0); setWave(1); setGameOver(false); setStarted(true);
  };

  useSpaceStart(restart, !started);

  const shoot = useCallback(() => { playShoot(); setBullets(b => b.length < 3 ? [...b, {x: pxRef.current, y: ROWS - 2}] : b); }, []);

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">👾</p>
        <p className="font-display text-4xl text-foreground">STAR INVADERS</p>
        <p className="text-sm text-muted-foreground">Arrows to move, Space to shoot. Stop the alien invasion!</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-neon-green px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">DEFEND EARTH</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Starts chill, ramps up as you score!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-neon-green">WAVE {wave}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <div className="grid gap-px rounded-lg overflow-hidden bg-border/10" style={{gridTemplateColumns:`repeat(${COLS},1fr)`,aspectRatio:'13/11',height:'100%',maxWidth:'100%'}}>
          {Array.from({length:ROWS}, (_,y) => Array.from({length:COLS}, (_,x) => {
            const isPlayer = x === px && y === ROWS - 1;
            const inv = invaders.find(i => i.alive && i.x === x && i.y === y);
            const bullet = bullets.find(b => b.x === x && b.y === y);
            return (
              <div key={`${x}-${y}`} className="aspect-square flex items-center justify-center text-xs">
                {isPlayer ? "🔺" : inv ? "👾" : bullet ? <span className="w-0.5 h-2 bg-neon-yellow" /> : ""}
              </div>
            );
          }))}
        </div>
      </div>
      {(() => {
        const controls = (
          <div className="flex gap-2 justify-center flex-shrink-0">
            <button onClick={() => setPx(p => Math.max(0, p-1))} className="rounded bg-muted px-4 py-2 font-bold active:bg-primary/20">←</button>
            <button onClick={shoot} className="rounded bg-primary px-4 py-2 font-display text-sm text-primary-foreground active:bg-primary/80">FIRE</button>
            <button onClick={() => setPx(p => Math.min(COLS-1, p+1))} className="rounded bg-muted px-4 py-2 font-bold active:bg-primary/20">→</button>
          </div>
        );
        return controls;
      })()}
      {gameOver && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3">
          <p className="font-display text-xl text-destructive">INVASION COMPLETE</p>
          <p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span> · Wave: {wave}</p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
