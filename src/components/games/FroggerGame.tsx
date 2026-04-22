import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { playJump, playHit, playScore, playSplash, playLoseLife, playGameOver, playVictory } from "@/lib/game-sounds";

const COLS = 9, ROWS = 11;
const LANE_TYPES = ["safe","road","road","road","road","water","water","water","water","water","goal"];

interface Obstacle { x: number; speed: number; kind: number; }

function createLanes(speedMult: number) {
  return LANE_TYPES.map((type, y) => {
    if (type === "road") {
      const speed = (y % 2 === 0 ? 1 : -1) * (0.3 + Math.random() * 0.3) * speedMult;
      const count = 2 + Math.floor(Math.random() * 2);
      const obs: Obstacle[] = [];
      for (let i = 0; i < count; i++) obs.push({x: Math.floor(Math.random() * COLS), speed, kind: Math.floor(Math.random()*3)});
      return {type, obstacles: obs};
    }
    if (type === "water") {
      const speed = (y % 2 === 0 ? 0.25 : -0.25) * speedMult;
      const obs: Obstacle[] = [];
      for (let i = 0; i < 3; i++) obs.push({x: i * 3 + Math.random() * 2, speed, kind: 0});
      return {type, obstacles: obs};
    }
    return {type, obstacles: [] as Obstacle[]};
  });
}

// Pixel-art renderer
function drawCar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, kind: number, dir: number) {
  ctx.save();
  if (dir < 0) { ctx.translate(x + size, y); ctx.scale(-1, 1); }
  else ctx.translate(x, y);
  const palettes = [
    ["#ff3366", "#cc1144", "#ffaaaa"], // red car
    ["#33ccff", "#1188cc", "#aaeeff"], // blue car
    ["#ffcc33", "#cc8811", "#ffeeaa"], // yellow car
  ];
  const [body, dark, light] = palettes[kind % 3];
  const u = size / 16;
  // body
  ctx.fillStyle = body;
  ctx.fillRect(2*u, 4*u, 12*u, 8*u);
  // roof
  ctx.fillStyle = dark;
  ctx.fillRect(4*u, 6*u, 8*u, 4*u);
  // windows
  ctx.fillStyle = "#88ddff";
  ctx.fillRect(5*u, 7*u, 6*u, 2*u);
  // wheels
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(2*u, 11*u, 3*u, 2*u);
  ctx.fillRect(11*u, 11*u, 3*u, 2*u);
  // headlight
  ctx.fillStyle = light;
  ctx.fillRect(13*u, 6*u, 1*u, 2*u);
  ctx.restore();
}

function drawLog(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, width: number) {
  const u = size / 16;
  // bark
  ctx.fillStyle = "#7a4a1a";
  ctx.fillRect(x, y + 4*u, width, 8*u);
  // top highlight
  ctx.fillStyle = "#a06628";
  ctx.fillRect(x, y + 4*u, width, 2*u);
  // shadow bottom
  ctx.fillStyle = "#5a3010";
  ctx.fillRect(x, y + 10*u, width, 2*u);
  // ring details
  ctx.fillStyle = "#3a1f08";
  for (let i = u; i < width; i += 6*u) {
    ctx.fillRect(x + i, y + 5*u, 1*u, 6*u);
  }
}

function drawFrog(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, frame: number) {
  const u = size / 16;
  // body
  ctx.fillStyle = "#3fdb3f";
  ctx.fillRect(3*u + x, 5*u + y, 10*u, 8*u);
  // belly highlight
  ctx.fillStyle = "#a8f0a8";
  ctx.fillRect(5*u + x, 9*u + y, 6*u, 3*u);
  // eyes
  ctx.fillStyle = "#fff";
  ctx.fillRect(4*u + x, 3*u + y, 3*u, 3*u);
  ctx.fillRect(9*u + x, 3*u + y, 3*u, 3*u);
  ctx.fillStyle = "#000";
  ctx.fillRect(5*u + x, 4*u + y, 1*u, 2*u);
  ctx.fillRect(10*u + x, 4*u + y, 1*u, 2*u);
  // legs (animate)
  ctx.fillStyle = "#2a9a2a";
  if (frame === 0) {
    ctx.fillRect(1*u + x, 11*u + y, 3*u, 2*u);
    ctx.fillRect(12*u + x, 11*u + y, 3*u, 2*u);
  } else {
    ctx.fillRect(2*u + x, 13*u + y, 3*u, 2*u);
    ctx.fillRect(11*u + x, 13*u + y, 3*u, 2*u);
  }
}

function drawLilyPad(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, glow: boolean) {
  const u = size / 16;
  if (glow) {
    ctx.shadowColor = "#88ff88";
    ctx.shadowBlur = 12;
  }
  ctx.fillStyle = "#2d8a2d";
  ctx.beginPath();
  ctx.ellipse(x + size/2, y + size/2, size*0.4, size*0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#5cba5c";
  ctx.fillRect(x + 6*u, y + 6*u, 4*u, 4*u);
}

export default function FroggerGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [px, setPx] = useState(4);
  const [py, setPy] = useState(0);
  const [lanes] = useState(() => createLanes(0.6));
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [gameOver, setGameOver] = useState(false);
  const [maxRow, setMaxRow] = useState(0);
  const [, setTick] = useState(0);
  const pRef = useRef({x:4,y:0});
  const hopFrameRef = useRef(0);

  const difficulty = useDifficulty(score, baseDifficulty);

  const move = useCallback((dx: number, dy: number) => {
    if (gameOver) return;
    const nx = Math.max(0, Math.min(COLS-1, pRef.current.x + dx));
    const ny = Math.max(0, Math.min(ROWS-1, pRef.current.y + dy));
    pRef.current = {x:nx, y:ny};
    setPx(nx); setPy(ny);
    hopFrameRef.current = (hopFrameRef.current + 1) % 2;
    playJump();
    if (ny > maxRow) { setMaxRow(ny); playScore(); setScore(s => s + 10); }
    if (ny === ROWS - 1) { playVictory(); setScore(s => s + 100); pRef.current = {x:4,y:0}; setPx(4); setPy(0); setMaxRow(0); }
  }, [gameOver, maxRow]);

  useEffect(() => {
    if (!started || gameOver) return;
    const handler = (e: KeyboardEvent) => {
      const map: Record<string,[number,number]> = {ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,1],s:[0,-1],a:[-1,0],d:[1,0]};
      const dir = map[e.key]; if (dir) { e.preventDefault(); move(dir[0], dir[1]); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [started, gameOver, move]);

  useTeslaInput({
    onUp: () => move(0, 1),
    onDown: () => move(0, -1),
    onLeft: () => move(-1, 0),
    onRight: () => move(1, 0),
    onConfirm: () => move(0, 1),
  }, started && !gameOver);

  // Animate obstacles
  useEffect(() => {
    if (!started || gameOver) return;
    const interval = setInterval(() => {
      const speedScale = difficulty.speedMultiplier;
      lanes.forEach(lane => {
        lane.obstacles.forEach(o => {
          o.x = (o.x + o.speed * 0.1 * speedScale + COLS) % COLS;
        });
      });
      const p = pRef.current;
      const lane = lanes[p.y];
      if (lane.type === "road") {
        const hit = lane.obstacles.some(o => Math.abs(Math.round(o.x) - p.x) < 1);
        if (hit) {
          playHit();
          if (lives <= 1) { playGameOver(); setGameOver(true); setLives(0); }
          else { playLoseLife(); setLives(l => l-1); pRef.current = {x:4,y:0}; setPx(4); setPy(0); }
        }
      }
      if (lane.type === "water") {
        const onLog = lane.obstacles.some(o => Math.abs(Math.round(o.x) - p.x) < 1.2);
        if (!onLog) {
          playSplash();
          if (lives <= 1) { playGameOver(); setGameOver(true); setLives(0); }
          else { playLoseLife(); setLives(l => l-1); pRef.current = {x:4,y:0}; setPx(4); setPy(0); }
        }
      }
      setTick(t => t+1);
    }, 100);
    return () => clearInterval(interval);
  }, [started, gameOver, lanes, lives, difficulty.speedMultiplier]);

  // Canvas renderer
  useEffect(() => {
    if (!started) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width, H = canvas.height;
    const cellW = W / COLS;
    const cellH = H / ROWS;
    let raf: number;
    let frameCount = 0;

    const render = () => {
      frameCount++;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = "#0a0e1a";
      ctx.fillRect(0, 0, W, H);

      for (let ry = 0; ry < ROWS; ry++) {
        const y = ROWS - 1 - ry;
        const lane = lanes[y];
        const yPx = ry * cellH;

        // lane background
        if (lane.type === "road") {
          ctx.fillStyle = "#2a2a30";
          ctx.fillRect(0, yPx, W, cellH);
          // lane lines
          ctx.fillStyle = "#ffd54a";
          const dashOff = (frameCount * 2) % 24;
          for (let lx = -dashOff; lx < W; lx += 24) {
            ctx.fillRect(lx, yPx + cellH/2 - 1, 12, 2);
          }
        } else if (lane.type === "water") {
          ctx.fillStyle = "#1a4a8a";
          ctx.fillRect(0, yPx, W, cellH);
          // wavy highlights
          ctx.fillStyle = "#3a7abf";
          for (let wx = 0; wx < W; wx += 8) {
            const wave = Math.sin((wx + frameCount * 2) * 0.1) * 2;
            ctx.fillRect(wx, yPx + cellH/2 + wave, 4, 1);
          }
        } else if (lane.type === "goal") {
          ctx.fillStyle = "#0d3a0d";
          ctx.fillRect(0, yPx, W, cellH);
          // lily pads at each column
          for (let c = 0; c < COLS; c++) {
            drawLilyPad(ctx, c * cellW, yPx, Math.min(cellW, cellH), c === Math.round(pRef.current.x) && y === py);
          }
        } else {
          // safe — grass
          ctx.fillStyle = "#1a3a1a";
          ctx.fillRect(0, yPx, W, cellH);
          ctx.fillStyle = "#2d5a2d";
          for (let gx = (frameCount % 8); gx < W; gx += 8) {
            ctx.fillRect(gx, yPx + cellH - 4, 2, 2);
          }
        }

        // obstacles
        lane.obstacles.forEach(o => {
          const ox = o.x * cellW;
          const size = Math.min(cellW, cellH);
          if (lane.type === "road") {
            drawCar(ctx, ox, yPx + (cellH - size) / 2, size, o.kind, Math.sign(o.speed));
          } else if (lane.type === "water") {
            drawLog(ctx, ox, yPx, size, size * 2);
          }
        });
      }

      // frog
      const fpx = px * cellW;
      const fpy = (ROWS - 1 - py) * cellH;
      const fSize = Math.min(cellW, cellH);
      drawFrog(ctx, fpx, fpy, fSize, hopFrameRef.current);

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [started, lanes, px, py]);

  useEffect(() => {
    if (gameOver && !savedRef.current) { savedRef.current = true; onGameOver(score, Math.round((Date.now()-startRef.current)/1000)); }
  }, [gameOver, score, onGameOver]);

  const restart = () => {
    savedRef.current = false; startRef.current = Date.now();
    setPx(4); setPy(0); pRef.current = {x:4,y:0};
    setScore(0); setLives(3); setGameOver(false); setMaxRow(0); setStarted(true);
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🐸</p>
        <p className="font-display text-4xl text-foreground">ROAD HOPPER</p>
        <p className="text-sm text-muted-foreground">Cross busy roads and rivers to reach safety. Arrow keys to hop!</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-neon-green px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">HOP!</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Traffic speeds up as you score higher!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span>{"❤️".repeat(lives)}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={360}
          height={440}
          className="rounded-lg neon-border"
          style={{ aspectRatio: '9/11', height: '100%', maxWidth: '100%', imageRendering: 'pixelated' }}
        />
      </div>
      <div className="grid grid-cols-3 gap-1 max-w-[220px] mx-auto flex-shrink-0">
        <div/><button onClick={() => move(0,1)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↑</button><div/>
        <button onClick={() => move(-1,0)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">←</button>
        <button onClick={() => move(0,-1)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↓</button>
        <button onClick={() => move(1,0)} className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">→</button>
      </div>
      {gameOver && (
        <motion.div initial={{opacity:0}} animate={{opacity:1}} className="text-center space-y-3">
          <p className="font-display text-xl text-destructive">SPLAT!</p>
          <p className="text-muted-foreground">Score: <span className="text-neon-yellow font-display">{score}</span></p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">TRY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
