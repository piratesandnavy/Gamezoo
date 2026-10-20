import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playShoot, playCapture, playGameOver, playLevelUp } from "@/lib/game-sounds";
import { useIsMobile } from "@/hooks/use-mobile";

const COLS = 11, ROWS = 14, MAX_WAVE = 10;
interface Alien { x: number; y: number; alive: boolean; swooping: boolean; sy: number; hp: number; }
interface Bullet { x: number; y: number; }
interface Boss { x: number; y: number; hp: number; maxHp: number; alive: boolean; dir: number; }

export default function GalagaGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const isMobile = useIsMobile();
  const [started, setStarted] = useState(false);
  const [px, setPx] = useState(5);
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [won, setWon] = useState(false);
  const [aliens, setAliens] = useState<Alien[]>([]);
  const [bullets, setBullets] = useState<Bullet[]>([]);
  const [dir, setDir] = useState(1);
  const [boss, setBoss] = useState<Boss | null>(null);
  const [lives, setLives] = useState(3);
  const pxRef = useRef(5);
  pxRef.current = px;

  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const difficulty = useDifficulty(score, baseDifficulty);

  // Touch support
  const touchRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const spawnWave = (w: number) => {
    const rows = Math.min(2 + Math.floor((w * difficulty.enemyMultiplier) / 2), 5);
    const a: Alien[] = [];
    for (let r = 0; r < rows; r++)
      for (let c = 2; c < COLS - 2; c++)
        a.push({ x: c, y: r + 1, alive: true, swooping: false, sy: 0, hp: 1 });
    return a;
  };

  const spawnBoss = (): Boss => ({
    x: Math.floor(COLS / 2), y: 2, hp: 20 + difficulty.index * 5,
    maxHp: 20 + difficulty.index * 5, alive: true, dir: 1,
  });

  const fire = useCallback(() => {
    playShoot();
    setBullets(b => b.length < 3 ? [...b, { x: pxRef.current, y: ROWS - 2 }] : b);
  }, []);

  // Keyboard
  useEffect(() => {
    if (!started || gameOver) return;
    const kd = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") setPx(p => Math.max(0, p - 1));
      if (e.key === "ArrowRight") setPx(p => Math.min(COLS - 1, p + 1));
      if (e.key === " ") { e.preventDefault(); fire(); }
    };
    window.addEventListener("keydown", kd);
    return () => window.removeEventListener("keydown", kd);
  }, [started, gameOver, fire]);

  // Touch swipe
  useEffect(() => {
    if (!started || gameOver || !isMobile) return;
    const el = containerRef.current;
    if (!el) return;
    const onStart = (e: TouchEvent) => { touchRef.current = e.touches[0].clientX; };
    const onMove = (e: TouchEvent) => {
      if (touchRef.current === null) return;
      const dx = e.touches[0].clientX - touchRef.current;
      if (Math.abs(dx) > 25) {
        setPx(p => dx > 0 ? Math.min(COLS - 1, p + 1) : Math.max(0, p - 1));
        touchRef.current = e.touches[0].clientX;
      }
    };
    const onEnd = () => { touchRef.current = null; };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd);
    return () => { el.removeEventListener("touchstart", onStart); el.removeEventListener("touchmove", onMove); el.removeEventListener("touchend", onEnd); };
  }, [started, gameOver, isMobile]);

  // Spawn waves
  useEffect(() => {
    if (!started || gameOver) return;
    if (wave > MAX_WAVE) {
      setBoss(spawnBoss());
      setAliens([]);
    } else {
      setBoss(null);
      setAliens(spawnWave(wave));
    }
  }, [started, wave, gameOver]);

  // Game loop
  useEffect(() => {
    if (!started || gameOver) return;
    const loopSpeed = Math.max(120, 300 / difficulty.speedMultiplier);
    const swoopChance = 0.01 + difficulty.index * 0.01;
    const interval = setInterval(() => {
      setBullets(prev => prev.map(b => ({ ...b, y: b.y - 1 })).filter(b => b.y >= 0));

      // Boss mode
      if (boss) {
        setBoss(prev => {
          if (!prev || !prev.alive) return prev;
          let b = { ...prev };
          b.x += b.dir;
          if (b.x >= COLS - 1) b.dir = -1;
          if (b.x <= 0) b.dir = 1;

          setBullets(bp => {
            let nb = [...bp];
            const hi = nb.findIndex(bl => bl.x === b.x && (bl.y === b.y || bl.y === b.y + 1));
            if (hi !== -1) {
              nb.splice(hi, 1);
              b.hp--;
              playCapture();
              setScore(s => s + 100);
              if (b.hp <= 0) {
                b.alive = false;
                playLevelUp();
                setScore(s => s + 2000);
                setWon(true);
                setGameOver(true);
              }
            }
            return nb;
          });
          return b;
        });
        return;
      }

      // Regular wave
      setAliens(prev => {
        let a = prev.map(al => ({ ...al }));
        const alive = a.filter(al => al.alive);
        if (alive.length === 0) {
          if (wave >= MAX_WAVE) {
            setWave(w => w + 1); // triggers boss
          } else {
            playLevelUp();
            setWave(w => w + 1);
          }
          return [];
        }
        const mx = Math.max(...alive.map(al => al.x)), mn = Math.min(...alive.map(al => al.x));
        let d = dir;
        if (mx >= COLS - 1 && d === 1) { d = -1; setDir(-1); }
        if (mn <= 0 && d === -1) { d = 1; setDir(1); }
        a = a.map(al => al.alive ? { ...al, x: al.x + d } : al);
        if (Math.random() < swoopChance) {
          const sw = alive[Math.floor(Math.random() * alive.length)];
          if (sw) sw.swooping = true;
        }
        a.forEach(al => { if (al.swooping) { al.sy += 0.5; if (al.y + al.sy > ROWS) { al.swooping = false; al.sy = 0; } } });
        setBullets(bp => {
          let nb = [...bp];
          a.forEach(al => {
            if (!al.alive) return;
            const hi = nb.findIndex(b => b.x === al.x && (b.y === al.y || b.y === Math.floor(al.y + al.sy)));
            if (hi !== -1) { al.alive = false; nb.splice(hi, 1); playCapture(); setScore(s => s + 50); }
          });
          return nb;
        });
        if (a.some(al => al.alive && (al.y >= ROWS - 1 || Math.floor(al.y + al.sy) >= ROWS - 1))) {
          setLives(l => {
            const nl = l - 1;
            if (nl <= 0) { playGameOver(); setGameOver(true); }
            return nl;
          });
        }
        return a;
      });
    }, loopSpeed);
    return () => clearInterval(interval);
  }, [started, gameOver, dir, difficulty.speedMultiplier, difficulty.index, boss, wave]);

  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      onGameOver(score, Math.round((Date.now() - startRef.current) / 1000), won);
    }
  }, [gameOver, score, onGameOver, won]);

  const restart = () => {
    savedRef.current = false; startRef.current = Date.now();
    setPx(5); setScore(0); setWave(1); setDir(1); setBullets([]);
    setGameOver(false); setWon(false); setBoss(null); setLives(3);
    setStarted(true);
  };

  if (!started) return (
    <div className="text-center space-y-4 py-8">
      <p className="text-[11rem] leading-none animate-float">🚀</p>
      <p className="font-display text-4xl text-foreground">GALAXY SWARM</p>
      <p className="text-sm text-muted-foreground">Blast alien swarms! Survive 10 waves & defeat the boss!</p>
      <p className="text-xs text-muted-foreground/70">{isMobile ? "Swipe to move • Tap FIRE to shoot" : "Arrows to move • Space to shoot"}</p>
      <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
      <button onClick={restart} className="rounded-lg bg-accent px-6 py-2 font-display text-sm text-accent-foreground tracking-wider hover:bg-accent/90">LAUNCH!</button>
    </div>
  );

  return (
    <div ref={containerRef} className="flex flex-col h-full w-full gap-2 touch-none select-none">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-accent">{boss ? "👑 BOSS" : `WAVE ${wave}/${MAX_WAVE}`}</span>
        <span className="text-xs">{"❤️".repeat(lives)}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>

      {boss && boss.alive && (
        <div className="w-full h-2 bg-muted rounded overflow-hidden">
          <div className="h-full bg-destructive transition-all" style={{ width: `${(boss.hp / boss.maxHp) * 100}%` }} />
        </div>
      )}

      <div className="flex-1 min-h-0 flex items-center justify-center">
        <div className="grid gap-px rounded-lg overflow-hidden" style={{ gridTemplateColumns: `repeat(${COLS},1fr)`, aspectRatio: '11/13', height: '100%', maxWidth: '100%' }}>
          {Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => {
            const isP = x === px && y === ROWS - 1;
            const al = aliens.find(a => a.alive && a.x === x && (a.swooping ? Math.floor(a.y + a.sy) === y : a.y === y));
            const isBoss = boss && boss.alive && boss.x === x && (boss.y === y || boss.y + 1 === y);
            const bull = bullets.find(b => b.x === x && b.y === y);
            return <div key={`${x}-${y}`} className="aspect-square flex items-center justify-center text-xs">
              {isP ? "🚀" : isBoss ? "👾" : al ? "👽" : bull ? <span className="w-0.5 h-2 bg-neon-yellow" /> : ""}
            </div>;
          }))}
        </div>
      </div>

      {/* Mobile controls */}
      <div className="flex gap-2 justify-center flex-shrink-0">
        <button onClick={() => setPx(p => Math.max(0, p - 1))} className="rounded bg-muted px-4 py-2 font-bold">←</button>
        <button onClick={fire} className="rounded bg-primary px-4 py-2 text-primary-foreground font-display text-sm">FIRE</button>
        <button onClick={() => setPx(p => Math.min(COLS - 1, p + 1))} className="rounded bg-muted px-4 py-2 font-bold">→</button>
      </div>

      {gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-3">
          {won ? (
            <>
              <p className="font-display text-xl text-neon-yellow">🎉 GALAXY LIBERATED!</p>
              <p className="text-muted-foreground">You defeated the alien boss!</p>
            </>
          ) : (
            <p className="font-display text-xl text-destructive">SWARM OVERWHELMED</p>
          )}
          <p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
