import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { playBounce, playBreak, playLoseLife, playVictory, playGameOver } from "@/lib/game-sounds";

const W = 300, H = 400, COLS = 8, BRICK_ROWS = 5;
const PADDLE_W = 50, BALL_R = 5;
const BRICK_W = W/COLS, BRICK_H = 16;
const COLORS = ["bg-secondary","bg-accent","bg-primary","bg-neon-green","bg-neon-yellow"];

function createBricks() {
  const bricks: {x:number;y:number;w:number;h:number;color:string;alive:boolean}[] = [];
  for (let r = 0; r < BRICK_ROWS; r++)
    for (let c = 0; c < COLS; c++)
      bricks.push({x:c*BRICK_W,y:r*BRICK_H+30,w:BRICK_W-2,h:BRICK_H-2,color:COLORS[r],alive:true});
  return bricks;
}

export default function BreakoutGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [gameOver, setGameOver] = useState(false);
  const stateRef = useRef({px:W/2,ball:{x:W/2,y:H-40,dx:2,dy:-2},bricks:createBricks()});
  const [,setTick] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);


  const boardContainerRef = useRef<HTMLDivElement>(null);
  const [boardScale, setBoardScale] = useState(1);
  const updateScale = useCallback(() => {
    const el = boardContainerRef.current;
    if (!el) return;
    const cw = el.clientWidth, ch = el.clientHeight;
    if (cw > 0 && ch > 0) setBoardScale(Math.min(cw / W, ch / H, 2.5));
  }, []);
  useEffect(() => { updateScale(); window.addEventListener("resize", updateScale); return () => window.removeEventListener("resize", updateScale); }, [updateScale, started]);

  const difficulty = useDifficulty(score, baseDifficulty);

  useEffect(() => {
    if (!started || gameOver) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key==="ArrowLeft") stateRef.current.px = Math.max(PADDLE_W/2, stateRef.current.px-12);
      if (e.key==="ArrowRight") stateRef.current.px = Math.min(W-PADDLE_W/2, stateRef.current.px+12);
    };
    const moveHandler = (e: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) stateRef.current.px = Math.max(PADDLE_W/2, Math.min(W-PADDLE_W/2, ((e.clientX-rect.left)/rect.width)*W));
    };
    window.addEventListener("keydown", handler);
    containerRef.current?.addEventListener("pointermove", moveHandler);
    const el = containerRef.current;
    return () => { window.removeEventListener("keydown", handler); el?.removeEventListener("pointermove", moveHandler); };
  }, [started, gameOver]);

  // Tesla steering wheel: scroll = move paddle
  useTeslaInput({
    onUp: () => { stateRef.current.px = Math.max(PADDLE_W / 2, stateRef.current.px - 12); },
    onDown: () => { stateRef.current.px = Math.min(W - PADDLE_W / 2, stateRef.current.px + 12); },
  }, started && !gameOver);

  useEffect(() => {
    if (!started || gameOver) return;
    const interval = setInterval(() => {
      const s = stateRef.current;
      const b = s.ball;
      // Ball speed scales with difficulty
      const speedScale = difficulty.speedMultiplier;
      b.x += b.dx * speedScale; b.y += b.dy * speedScale;
      if (b.x<=BALL_R||b.x>=W-BALL_R) b.dx*=-1;
      if (b.y<=BALL_R) b.dy = Math.abs(b.dy);
      if (b.y>=H-25 && b.dy>0 && Math.abs(b.x-s.px)<PADDLE_W/2+BALL_R) {
        playBounce();
        b.dy=-Math.abs(b.dy); b.dx+=(b.x-s.px)*0.1;
      }
      if (b.y>H) {
        playLoseLife();
        setLives(l => { if(l<=1){setGameOver(true);return 0;} return l-1; });
        b.x=W/2;b.y=H-40;b.dx=2;b.dy=-2;
      }
      s.bricks.forEach(br => {
        if (!br.alive) return;
        if (b.x>br.x && b.x<br.x+br.w && b.y>br.y && b.y<br.y+br.h) {
          br.alive = false; b.dy*=-1; playBreak(); setScore(sc=>sc+20);
        }
      });
      if (s.bricks.every(br=>!br.alive)) { playVictory(); setScore(sc=>sc+500); setGameOver(true); }
      setTick(t=>t+1);
    }, 16);
    return () => clearInterval(interval);
  }, [started, gameOver, difficulty.speedMultiplier]);

  useEffect(() => {
    if (gameOver && !savedRef.current) { savedRef.current = true; if (!stateRef.current.bricks.every(b=>!b.alive)) playGameOver(); onGameOver(score, Math.round((Date.now()-startRef.current)/1000)); }
  }, [gameOver, score, onGameOver]);

  const restart = () => {
    savedRef.current = false; startRef.current = Date.now();
    stateRef.current = {px:W/2,ball:{x:W/2,y:H-40,dx:2,dy:-2},bricks:createBricks()};
    setScore(0); setLives(3); setGameOver(false); setStarted(true);
  };

  useSpaceStart(restart, !started);

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🧱</p>
        <p className="font-display text-4xl text-foreground">BRICK BREAKER</p>
        <p className="text-sm text-muted-foreground">Move the paddle to bounce the ball and smash all bricks!</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">BREAK</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Ball speeds up as you score higher!</p>
      </div>
    );
  }

  const s = stateRef.current;
  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span>{"❤️".repeat(lives)}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
        <div ref={containerRef} className="relative rounded-xl border border-secondary/30 overflow-hidden bg-muted/10 touch-none" style={{width:W,height:H,transform:`scale(${boardScale})`,transformOrigin:'center center'}}>
          {s.bricks.filter(b=>b.alive).map((br,i) => <div key={i} className={`absolute ${br.color} rounded-sm`} style={{left:br.x,top:br.y,width:br.w,height:br.h}} />)}
          <div className="absolute bg-primary rounded glow-cyan" style={{left:s.px-PADDLE_W/2,top:H-18,width:PADDLE_W,height:8}} />
          <div className="absolute bg-foreground rounded-full" style={{left:s.ball.x-BALL_R,top:s.ball.y-BALL_R,width:BALL_R*2,height:BALL_R*2}} />
        </div>
      </div>
      {!gameOver && (
        <BreakoutPaddleButtons stateRef={stateRef} />
      )}
      {gameOver && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3 flex-shrink-0">
          <p className={`font-display text-xl ${s.bricks.every(b=>!b.alive)?"text-neon-green":"text-destructive"}`}>
            {s.bricks.every(b=>!b.alive)?"ALL CLEAR!":"GAME OVER"}
          </p>
          <p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}

function BreakoutPaddleButtons({ stateRef }: { stateRef: React.MutableRefObject<{px:number; ball:{x:number;y:number;dx:number;dy:number}; bricks:any[]}> }) {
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
