import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { playBounce, playScore, playVictory, playGameOver } from "@/lib/game-sounds";

const W = 300, H = 400, PADDLE_W = 60, PADDLE_H = 8, BALL_R = 6;

export default function PongGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [playerScore, setPlayerScore] = useState(0);
  const [aiScore, setAiScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({
    px: W/2, ball: {x:W/2,y:H/2,dx:2,dy:-2}, aiX: W/2,
  });

  const totalScore = playerScore * 100;

  const boardContainerRef = useRef<HTMLDivElement>(null);
  const [boardScale, setBoardScale] = useState(1);
  const updateScale = useCallback(() => {
    const el = boardContainerRef.current;
    if (!el) return;
    const cw = el.clientWidth, ch = el.clientHeight;
    if (cw > 0 && ch > 0) setBoardScale(Math.min(cw / W, ch / H, 2.5));
  }, []);
  useEffect(() => { updateScale(); window.addEventListener("resize", updateScale); return () => window.removeEventListener("resize", updateScale); }, [updateScale, started]);

  const difficulty = useDifficulty(totalScore);

  useEffect(() => {
    if (!started || gameOver) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") stateRef.current.px = Math.max(PADDLE_W/2, stateRef.current.px - 15);
      if (e.key === "ArrowRight") stateRef.current.px = Math.min(W - PADDLE_W/2, stateRef.current.px + 15);
    };
    const moveHandler = (e: PointerEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) stateRef.current.px = Math.max(PADDLE_W/2, Math.min(W - PADDLE_W/2, ((e.clientX - rect.left) / rect.width) * W));
    };
    window.addEventListener("keydown", handler);
    canvasRef.current?.addEventListener("pointermove", moveHandler);
    const el = canvasRef.current;
    return () => { window.removeEventListener("keydown", handler); el?.removeEventListener("pointermove", moveHandler); };
  }, [started, gameOver]);

  // Tesla steering wheel: scroll = move paddle
  useTeslaInput({
    onUp: () => { stateRef.current.px = Math.max(PADDLE_W / 2, stateRef.current.px - 15); },
    onDown: () => { stateRef.current.px = Math.min(W - PADDLE_W / 2, stateRef.current.px + 15); },
  }, started && !gameOver);

  const [, setTick] = useState(0);
  useEffect(() => {
    if (!started || gameOver) return;
    const interval = setInterval(() => {
      const s = stateRef.current;
      const b = s.ball;
      const speedScale = difficulty.speedMultiplier;
      b.x += b.dx * speedScale; b.y += b.dy * speedScale;
      if (b.x <= BALL_R || b.x >= W - BALL_R) b.dx *= -1;
      // AI tracking speed scales with difficulty: chill=slow, insane=very responsive
      const aiSpeed = 0.03 + difficulty.index * 0.02;
      s.aiX += (b.x - s.aiX) * aiSpeed;
      if (b.y >= H - 20 && b.dy > 0 && Math.abs(b.x - s.px) < PADDLE_W/2 + BALL_R) {
        playBounce();
        b.dy = -Math.abs(b.dy) - 0.2;
        b.dx += (b.x - s.px) * 0.1;
      }
      if (b.y <= 20 && b.dy < 0 && Math.abs(b.x - s.aiX) < PADDLE_W/2 + BALL_R) {
        b.dy = Math.abs(b.dy) + 0.2;
      }
      if (b.y < 0) { playScore(); setPlayerScore(sc => { const ns = sc+1; if(ns>=5) setGameOver(true); return ns; }); b.x=W/2; b.y=H/2; b.dx=2; b.dy=2; }
      if (b.y > H) { setAiScore(sc => { const ns = sc+1; if(ns>=5) setGameOver(true); return ns; }); b.x=W/2; b.y=H/2; b.dx=2; b.dy=-2; }
      setTick(t => t + 1);
    }, 16);
    return () => clearInterval(interval);
  }, [started, gameOver, difficulty.speedMultiplier, difficulty.index]);

  useEffect(() => {
    if (gameOver && !savedRef.current) { savedRef.current = true; if(playerScore>=5) playVictory(); else playGameOver(); onGameOver(playerScore * 100, Math.round((Date.now() - startRef.current) / 1000)); }
  }, [gameOver, playerScore, onGameOver]);

  const restart = () => {
    savedRef.current = false; startRef.current = Date.now();
    stateRef.current = {px: W/2, ball: {x:W/2,y:H/2,dx:2,dy:-2}, aiX: W/2};
    setPlayerScore(0); setAiScore(0); setGameOver(false); setStarted(true);
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🏓</p>
        <p className="font-display text-4xl text-foreground">NEON PONG</p>
        <p className="text-sm text-muted-foreground">Move your paddle with arrows or mouse. First to 5 wins!</p>
        <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">PLAY</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ AI gets smarter as you score more points!</p>
      </div>
    );
  }

  const s = stateRef.current;
  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-center gap-8 text-lg font-display">
        <span className="text-muted-foreground">AI: {aiScore}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="text-primary">YOU: {playerScore}</span>
      </div>
      <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        <div ref={canvasRef} className="relative rounded-xl border border-primary/30 overflow-hidden bg-muted/10 touch-none" style={{width:W,height:H,transform:`scale(${boardScale})`,transformOrigin:'center center'}}>
          <div className="absolute left-0 right-0 top-1/2 border-t border-dashed border-primary/20" />
          <div className="absolute bg-secondary rounded" style={{left:s.aiX-PADDLE_W/2,top:10,width:PADDLE_W,height:PADDLE_H}} />
          <div className="absolute bg-primary rounded glow-cyan" style={{left:s.px-PADDLE_W/2,top:H-18,width:PADDLE_W,height:PADDLE_H}} />
          <div className="absolute bg-neon-yellow rounded-full" style={{left:s.ball.x-BALL_R,top:s.ball.y-BALL_R,width:BALL_R*2,height:BALL_R*2}} />
        </div>
      </div>
      {!gameOver && (
        <PaddleButtons stateRef={stateRef} />
      )}
      {gameOver && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3">
          <p className={`font-display text-xl ${playerScore>=5?"text-neon-green":"text-destructive"}`}>{playerScore>=5?"YOU WIN!":"AI WINS"}</p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">REMATCH</button>
        </motion.div>
      )}
    </div>
  );
}

function PaddleButtons({ stateRef }: { stateRef: React.MutableRefObject<{px:number; ball:{x:number;y:number;dx:number;dy:number}; aiX:number}> }) {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; } };
  const startMove = (dir: number) => { stop(); intervalRef.current = setInterval(() => { stateRef.current.px = Math.max(PADDLE_W/2, Math.min(W - PADDLE_W/2, stateRef.current.px + dir * 8)); }, 16); };
  useEffect(() => stop, []);
  return (
    <div className="flex items-center justify-center gap-8 py-2 flex-shrink-0">
      <button
        className="touch-none w-14 h-14 md:w-16 md:h-16 rounded-full bg-muted/60 border border-primary/30 flex items-center justify-center active:bg-primary/30"
        onPointerDown={() => startMove(-1)} onPointerUp={stop} onPointerLeave={stop}
      ><ChevronLeft className="w-6 h-6 text-foreground" /></button>
      <button
        className="touch-none w-14 h-14 md:w-16 md:h-16 rounded-full bg-muted/60 border border-primary/30 flex items-center justify-center active:bg-primary/30"
        onPointerDown={() => startMove(1)} onPointerUp={stop} onPointerLeave={stop}
      ><ChevronRight className="w-6 h-6 text-foreground" /></button>
    </div>
  );
}
