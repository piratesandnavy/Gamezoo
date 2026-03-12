import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";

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
    px: W/2, ball: {x:W/2,y:H/2,dx:3,dy:-3}, aiX: W/2,
  });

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

  const [, setTick] = useState(0);
  useEffect(() => {
    if (!started || gameOver) return;
    const interval = setInterval(() => {
      const s = stateRef.current;
      const b = s.ball;
      b.x += b.dx; b.y += b.dy;
      // Walls
      if (b.x <= BALL_R || b.x >= W - BALL_R) b.dx *= -1;
      // AI paddle (top)
      s.aiX += (b.x - s.aiX) * 0.06;
      // Player paddle collision (bottom)
      if (b.y >= H - 20 && b.dy > 0 && Math.abs(b.x - s.px) < PADDLE_W/2 + BALL_R) {
        b.dy = -Math.abs(b.dy) - 0.2;
        b.dx += (b.x - s.px) * 0.1;
      }
      // AI paddle collision (top)
      if (b.y <= 20 && b.dy < 0 && Math.abs(b.x - s.aiX) < PADDLE_W/2 + BALL_R) {
        b.dy = Math.abs(b.dy) + 0.2;
      }
      // Score
      if (b.y < 0) { setPlayerScore(sc => { const ns = sc+1; if(ns>=5) setGameOver(true); return ns; }); b.x=W/2; b.y=H/2; b.dx=3; b.dy=3; }
      if (b.y > H) { setAiScore(sc => { const ns = sc+1; if(ns>=5) setGameOver(true); return ns; }); b.x=W/2; b.y=H/2; b.dx=3; b.dy=-3; }
      setTick(t => t + 1);
    }, 16);
    return () => clearInterval(interval);
  }, [started, gameOver]);

  useEffect(() => {
    if (gameOver && !savedRef.current) { savedRef.current = true; onGameOver(playerScore * 100, Math.round((Date.now() - startRef.current) / 1000)); }
  }, [gameOver, playerScore, onGameOver]);

  const restart = () => {
    savedRef.current = false; startRef.current = Date.now();
    stateRef.current = {px: W/2, ball: {x:W/2,y:H/2,dx:3,dy:-3}, aiX: W/2};
    setPlayerScore(0); setAiScore(0); setGameOver(false); setStarted(true);
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🏓</p>
        <p className="font-display text-4xl text-foreground">NEON PONG</p>
        <p className="text-sm text-muted-foreground">Move your paddle with arrows or mouse. First to 5 wins!</p>
        <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">PLAY</button>
      </div>
    );
  }

  const s = stateRef.current;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-center gap-8 text-lg font-display">
        <span className="text-muted-foreground">AI: {aiScore}</span>
        <span className="text-primary">YOU: {playerScore}</span>
      </div>
      <div ref={canvasRef} className="relative mx-auto rounded-xl border border-primary/30 overflow-hidden bg-muted/10 touch-none" style={{width:W,height:H,maxWidth:"100%",aspectRatio:`${W}/${H}`}}>
        {/* Center line */}
        <div className="absolute left-0 right-0 top-1/2 border-t border-dashed border-primary/20" />
        {/* AI paddle */}
        <div className="absolute bg-secondary rounded" style={{left:s.aiX-PADDLE_W/2,top:10,width:PADDLE_W,height:PADDLE_H}} />
        {/* Player paddle */}
        <div className="absolute bg-primary rounded glow-cyan" style={{left:s.px-PADDLE_W/2,top:H-18,width:PADDLE_W,height:PADDLE_H}} />
        {/* Ball */}
        <div className="absolute bg-neon-yellow rounded-full" style={{left:s.ball.x-BALL_R,top:s.ball.y-BALL_R,width:BALL_R*2,height:BALL_R*2}} />
      </div>
      {gameOver && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3">
          <p className={`font-display text-xl ${playerScore>=5?"text-neon-green":"text-destructive"}`}>{playerScore>=5?"YOU WIN!":"AI WINS"}</p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">REMATCH</button>
        </motion.div>
      )}
    </div>
  );
}
