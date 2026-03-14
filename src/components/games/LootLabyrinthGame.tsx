import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 480, H = 360;
const TILE = 20;
const COLS = 23, ROWS = 17;

type Cell = "wall" | "floor" | "key" | "door" | "chest" | "spike" | "exit";
interface Trap { x: number; y: number; active: boolean; timer: number; }

function generateMaze(level: number): { grid: Cell[][]; keys: number } {
  const grid: Cell[][] = Array.from({ length: ROWS }, () => Array(COLS).fill("wall"));
  // recursive backtrack
  const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));

  function carve(y: number, x: number) {
    visited[y][x] = true;
    grid[y][x] = "floor";
    const dirs = [[0, 2], [0, -2], [2, 0], [-2, 0]].sort(() => Math.random() - 0.5);
    for (const [dy, dx] of dirs) {
      const ny = y + dy, nx = x + dx;
      if (ny > 0 && ny < ROWS - 1 && nx > 0 && nx < COLS - 1 && !visited[ny][nx]) {
        grid[y + dy / 2][x + dx / 2] = "floor";
        carve(ny, nx);
      }
    }
  }
  carve(1, 1);

  // place items
  const floors: [number, number][] = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x] === "floor" && !(y === 1 && x === 1)) floors.push([y, x]);
  floors.sort(() => Math.random() - 0.5);

  let placed = 0;
  const numKeys = 2 + Math.min(level, 4);
  for (let i = 0; i < numKeys && placed < floors.length; i++) { const [y, x] = floors[placed++]; grid[y][x] = "key"; }
  for (let i = 0; i < 2 + level && placed < floors.length; i++) { const [y, x] = floors[placed++]; grid[y][x] = "chest"; }
  for (let i = 0; i < 3 + level * 2 && placed < floors.length; i++) { const [y, x] = floors[placed++]; grid[y][x] = "spike"; }
  // doors
  for (let i = 0; i < 2 + level && placed < floors.length; i++) { const [y, x] = floors[placed++]; grid[y][x] = "door"; }
  // exit far from start
  const far = floors.filter(([y, x]) => Math.abs(y - 1) + Math.abs(x - 1) > ROWS / 2 + COLS / 2);
  if (far.length > 0) { const [y, x] = far[0]; grid[y][x] = "exit"; }
  else { const [y, x] = floors[floors.length - 1]; grid[y][x] = "exit"; }

  return { grid, keys: numKeys };
}

export default function LootLabyrinthGame({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const keysRef = useRef(new Set<string>());
  const stateRef = useRef<any>(null);

  const reset = () => { stateRef.current = null; setScore(0); setGameOver(false); setStarted(false); };

  const init = useCallback(() => {
    const { grid, keys } = generateMaze(1);
    return {
      px: 1, py: 1, hp: 5, score: 0, level: 1,
      keysHeld: 0, keysNeeded: keys, grid,
      moveCooldown: 0, gameOver: false, particles: [] as any[],
      revealed: Array.from({ length: ROWS }, () => Array(COLS).fill(false)),
    };
  }, []);

  useEffect(() => {
    if (!started || gameOver) return;
    if (!stateRef.current) stateRef.current = init();
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const s = stateRef.current;

    const kd = (e: KeyboardEvent) => { keysRef.current.add(e.key); e.preventDefault(); };
    const ku = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);

    let raf: number, tick = 0;

    const revealAround = (py: number, px: number, r: number) => {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const ny = py + dy, nx = px + dx;
        if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) s.revealed[ny][nx] = true;
      }
    };

    const nextLevel = () => {
      s.level++;
      const { grid, keys } = generateMaze(s.level);
      s.grid = grid; s.px = 1; s.py = 1; s.keysHeld = 0; s.keysNeeded = keys;
      s.revealed = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
      playScore();
    };

    const loop = () => {
      tick++;
      const keys = keysRef.current;

      if (!s.gameOver) {
        revealAround(s.py, s.px, 3);

        if (s.moveCooldown > 0) s.moveCooldown--;
        if (s.moveCooldown === 0) {
          let dx = 0, dy = 0;
          if (keys.has("ArrowUp") || keys.has("w")) dy = -1;
          else if (keys.has("ArrowDown") || keys.has("s")) dy = 1;
          else if (keys.has("ArrowLeft") || keys.has("a")) dx = -1;
          else if (keys.has("ArrowRight") || keys.has("d")) dx = 1;

          if (dx || dy) {
            const nx = s.px + dx, ny = s.py + dy;
            const cell = s.grid[ny]?.[nx];
            if (cell && cell !== "wall" && !(cell === "door" && s.keysHeld === 0)) {
              if (cell === "door") { s.keysHeld--; s.grid[ny][nx] = "floor"; }
              s.px = nx; s.py = ny; s.moveCooldown = 8;

              if (cell === "key") { s.keysHeld++; s.grid[ny][nx] = "floor"; s.score += 20; playScore(); }
              if (cell === "chest") { s.grid[ny][nx] = "floor"; s.score += 50; s.hp = Math.min(s.hp + 1, 8); playScore(); }
              if (cell === "spike") { s.hp--; playHit(); s.grid[ny][nx] = "floor";
                if (s.hp <= 0) { s.gameOver = true; setScore(s.score); setGameOver(true); playGameOver(); onGameOver(s.score); }
              }
              if (cell === "exit") { s.score += 100 * s.level; nextLevel(); }
            }
          }
        }
        if (tick % 10 === 0) setScore(s.score);
      }

      // ─── RENDER ───
      ctx.fillStyle = "#0a0a0a"; ctx.fillRect(0, 0, W, H);

      const offX = (W - COLS * TILE) / 2, offY = (H - ROWS * TILE) / 2;
      ctx.save(); ctx.translate(offX, offY);

      // tiles
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const px = x * TILE, py = y * TILE;
        const cell = s.grid[y][x];

        if (!s.revealed[y][x]) { ctx.fillStyle = "#111"; ctx.fillRect(px, py, TILE, TILE); continue; }

        if (cell === "wall") {
          ctx.fillStyle = "#3e2723"; ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = "#4e342e"; ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 4);
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? "#1a1410" : "#1e1814";
          ctx.fillRect(px, py, TILE, TILE);
        }

        if (cell === "key") {
          ctx.fillStyle = "#ffd600"; ctx.fillRect(px + 6, py + 4, 8, 4);
          ctx.fillRect(px + 6, py + 8, 3, 8); ctx.fillRect(px + 10, py + 12, 4, 2);
        }
        if (cell === "door") {
          ctx.fillStyle = "#795548"; ctx.fillRect(px + 2, py + 1, TILE - 4, TILE - 2);
          ctx.fillStyle = "#ffd600"; ctx.fillRect(px + TILE - 7, py + 8, 3, 3);
        }
        if (cell === "chest") {
          ctx.fillStyle = "#8d6e63"; ctx.fillRect(px + 3, py + 6, TILE - 6, TILE - 8);
          ctx.fillStyle = "#ffd600"; ctx.fillRect(px + 8, py + 9, 4, 4);
        }
        if (cell === "spike") {
          ctx.fillStyle = "#9e9e9e";
          for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(px + 3 + i * 6, py + TILE - 2); ctx.lineTo(px + 6 + i * 6, py + 4); ctx.lineTo(px + 9 + i * 6, py + TILE - 2); ctx.fill(); }
        }
        if (cell === "exit") {
          ctx.fillStyle = `hsl(${tick * 2 % 360}, 70%, 60%)`; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
          ctx.fillStyle = "#fff"; ctx.font = "12px monospace"; ctx.fillText("▼", px + 5, py + 15);
        }
      }

      // torch light
      const tGrad = ctx.createRadialGradient(s.px * TILE + TILE / 2, s.py * TILE + TILE / 2, TILE, s.px * TILE + TILE / 2, s.py * TILE + TILE / 2, TILE * 4);
      tGrad.addColorStop(0, "rgba(255,200,100,0.08)");
      tGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = tGrad; ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);

      // darkness overlay
      const dGrad = ctx.createRadialGradient(s.px * TILE + TILE / 2, s.py * TILE + TILE / 2, TILE * 2.5, s.px * TILE + TILE / 2, s.py * TILE + TILE / 2, TILE * 5);
      dGrad.addColorStop(0, "rgba(0,0,0,0)");
      dGrad.addColorStop(1, "rgba(0,0,0,0.7)");
      ctx.fillStyle = dGrad; ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);

      // player
      const ppx = s.px * TILE, ppy = s.py * TILE;
      ctx.fillStyle = "#4fc3f7"; ctx.fillRect(ppx + 3, ppy + 2, TILE - 6, TILE - 4);
      ctx.fillStyle = "#fff"; ctx.fillRect(ppx + 5, ppy + 5, 3, 3); ctx.fillRect(ppx + 12, ppy + 5, 3, 3);
      // torch glow
      ctx.fillStyle = `rgba(255,180,50,${0.15 + Math.sin(tick * 0.1) * 0.05})`;
      ctx.beginPath(); ctx.arc(ppx + TILE / 2, ppy + TILE / 2, TILE * 1.5, 0, Math.PI * 2); ctx.fill();

      ctx.restore();

      // minimap
      const mm = 3;
      ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(W - COLS * mm - 8, 4, COLS * mm + 6, ROWS * mm + 6);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (!s.revealed[y][x]) continue;
        const cell = s.grid[y][x];
        ctx.fillStyle = cell === "wall" ? "#3e2723" : cell === "exit" ? "#6af" : cell === "key" ? "#ffd600" : "#2a2018";
        ctx.fillRect(W - COLS * mm - 5 + x * mm, 7 + y * mm, mm - 1, mm - 1);
      }
      ctx.fillStyle = "#4fc3f7"; ctx.fillRect(W - COLS * mm - 5 + s.px * mm, 7 + s.py * mm, mm, mm);

      // HUD
      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, H - 24, W, 24);
      ctx.font = "bold 11px monospace";
      ctx.fillStyle = "#ef5350"; ctx.fillText(`♥ ${s.hp}`, 8, H - 8);
      ctx.fillStyle = "#ffd600"; ctx.fillText(`🔑 ${s.keysHeld}`, 60, H - 8);
      ctx.fillStyle = "#aaa"; ctx.fillText(`Floor ${s.level}`, 120, H - 8);
      ctx.fillStyle = "#fff"; ctx.fillText(`${s.score}pts`, W - 80, H - 8);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver, onGameOver, init]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[4/3] bg-black" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Arrow keys to explore. Collect keys 🔑 to open doors. Find the exit! 🏰</p>
          <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">START</button>
        </motion.div>
      )}
      {gameOver && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-lg text-foreground">Score: {score}</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
