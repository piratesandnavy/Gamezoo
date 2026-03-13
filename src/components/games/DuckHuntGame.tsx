import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playShoot, playCapture, playInvalid, playGameOver } from "@/lib/game-sounds";

interface Duck { id: number; x: number; y: number; dx: number; dy: number; alive: boolean; }

export default function DuckHuntGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [ducks, setDucks] = useState<Duck[]>([]);
  const [round, setRound] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const nextId = useRef(0);


  const boardContainerRef = useRef<HTMLDivElement>(null);
  const [boardScale, setBoardScale] = useState(1);
  const updateScale = useCallback(() => {
    const el = boardContainerRef.current;
    if (!el) return;
    const cw = el.clientWidth, ch = el.clientHeight;
    if (cw > 0 && ch > 0) setBoardScale(Math.min(cw / 300, ch / 300, 2.5));
  }, []);
  useEffect(() => { updateScale(); window.addEventListener("resize", updateScale); return () => window.removeEventListener("resize", updateScale); }, [updateScale, started]);

  const difficulty = useDifficulty(score, baseDifficulty);

  const spawnDuck = () => {
    const id = nextId.current++;
    const fromLeft = Math.random() > 0.5;
    const speedMult = difficulty.speedMultiplier;
    setDucks(prev => [...prev, {
      id, x: fromLeft ? 0 : 280, y: 150 + Math.random() * 100,
      dx: (fromLeft ? 1 : -1) * (2 + Math.random() * 2) * speedMult,
      dy: -(1 + Math.random() * 2) * speedMult, alive: true,
    }]);
  };

  useEffect(() => {
    if (!started || gameOver) return;
    spawnDuck();
    const spawnRate = Math.max(500, 2000 / difficulty.speedMultiplier - Math.min(round * 100, 1500));
    const interval = setInterval(spawnDuck, spawnRate);
    return () => clearInterval(interval);
  }, [started, gameOver, round, difficulty.speedMultiplier]);

  useEffect(() => {
    if (!started || gameOver) return;
    const interval = setInterval(() => {
      setDucks(prev => {
        const updated = prev.map(d => {
          if (!d.alive) return d;
          let ny = d.y + d.dy;
          let nx = d.x + d.dx;
          if (ny < 0) ny = 0;
          if (ny > 280) { d.dy = -Math.abs(d.dy); ny = 280; }
          if (nx < 0 || nx > 280) d.dx *= -1;
          return {...d, x: Math.max(0,Math.min(280,nx)), y: Math.max(0,Math.min(280,ny))};
        });
        return updated.filter(d => d.alive || d.y < 350);
      });
    }, 30);
    return () => clearInterval(interval);
  }, [started, gameOver]);

  const shoot = (id: number) => {
    playCapture();
    setDucks(prev => prev.map(d => d.id === id ? {...d, alive: false, dy: 5, dx: 0} : d));
    setScore(s => { const ns = s + 50; if (ns % 200 === 0) setRound(r => r + 1); return ns; });
  };

  const maxMisses = Math.max(5, Math.round(10 * difficulty.forgivenessMultiplier));
  const handleMiss = () => {
    playInvalid();
    setMisses(m => { const nm = m + 1; if (nm >= maxMisses) { playGameOver(); setGameOver(true); } return nm; });
  };

  useEffect(() => {
    if (gameOver && !savedRef.current) { savedRef.current = true; onGameOver(score, Math.round((Date.now()-startRef.current)/1000)); }
  }, [gameOver, score, onGameOver]);

  const restart = () => {
    savedRef.current = false; startRef.current = Date.now();
    setScore(0); setMisses(0); setDucks([]); setRound(1); setGameOver(false); setStarted(true);
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🦆</p>
        <p className="font-display text-4xl text-foreground">DUCK BLAST</p>
        <p className="text-sm text-muted-foreground">Click/tap the ducks to shoot them! Don't miss too many!</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">HUNT!</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Ducks get faster as you score!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-destructive">❌ {misses}/{maxMisses}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        <div
          className="relative rounded-xl border border-neon-green/30 overflow-hidden bg-gradient-to-b from-primary/5 to-neon-green/10 cursor-crosshair"
          style={{width:300,height:300,transform:`scale(${boardScale})`,transformOrigin:'center center'}}
          onClick={handleMiss}
        >
          <div className="absolute bottom-0 left-0 right-0 h-12 bg-neon-green/20" />
          <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-2xl select-none">🐕</div>
          {ducks.filter(d => d.alive).map(d => (
            <motion.div
              key={d.id}
              className="absolute text-3xl cursor-pointer select-none hover:scale-125 transition-transform"
              style={{left:d.x,top:d.y}}
              onClick={(e) => { e.stopPropagation(); shoot(d.id); }}
            >
              🦆
            </motion.div>
          ))}
          {ducks.filter(d => !d.alive).map(d => (
            <div key={d.id} className="absolute text-2xl opacity-50" style={{left:d.x,top:d.y}}>💥</div>
          ))}
        </div>
      </div>
      {gameOver && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3">
          <p className="font-display text-xl text-destructive">TOO MANY MISSES!</p>
          <p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
