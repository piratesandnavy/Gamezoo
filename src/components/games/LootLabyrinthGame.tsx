import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";
import GameOverScreen from "./GameOverScreen";
import ControlHint from "./ControlHint";
import { useSpaceStart } from "@/hooks/use-space-start";

const W = 640, H = 480;
const TILE = 20;
const COLS = 31, ROWS = 23;

type Cell = "wall" | "floor" | "key" | "door" | "chest" | "spike" | "exit";
type MonsterType = "slime" | "ghost";

interface Monster {
  x: number; y: number;
  type: MonsterType;
  alive: boolean;
  moveTick: number;
}

interface LevelConfig {
  keys: number; chests: number; spikes: number;
  slimes: number; ghosts: number;
}

const LEVEL_CONFIGS: LevelConfig[] = [
  { keys: 3, chests: 3, spikes: 4, slimes: 0, ghosts: 0 },
  { keys: 4, chests: 4, spikes: 6, slimes: 2, ghosts: 0 },
  { keys: 5, chests: 5, spikes: 9, slimes: 2, ghosts: 2 },
];

const MAX_FLOORS = 3;

// BFS reachability check from a start position, optionally treating doors as walls
function bfs(grid: Cell[][], startY: number, startX: number, passDoors: boolean): boolean[][] {
  const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  const queue: [number, number][] = [[startY, startX]];
  visited[startY][startX] = true;
  while (queue.length > 0) {
    const [y, x] = queue.shift()!;
    for (const [dy, dx] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const ny = y + dy, nx = x + dx;
      if (ny < 0 || ny >= ROWS || nx < 0 || nx >= COLS) continue;
      if (visited[ny][nx]) continue;
      const cell = grid[ny][nx];
      if (cell === "wall") continue;
      if (cell === "door" && !passDoors) continue;
      visited[ny][nx] = true;
      queue.push([ny, nx]);
    }
  }
  return visited;
}

function generateMaze(levelIdx: number): { grid: Cell[][]; monsters: Monster[] } {
  const cfg = LEVEL_CONFIGS[Math.min(levelIdx, LEVEL_CONFIGS.length - 1)];

  for (let attempt = 0; attempt < 50; attempt++) {
    const grid: Cell[][] = Array.from({ length: ROWS }, () => Array(COLS).fill("wall") as Cell[]);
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

    const floors: [number, number][] = [];
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++)
        if (grid[y][x] === "floor" && !(y === 1 && x === 1)) floors.push([y, x]);
    floors.sort(() => Math.random() - 0.5);

    // Place exit far from start first
    const exitCandidates = floors.filter(([y, x]) => Math.abs(y - 1) + Math.abs(x - 1) > (ROWS + COLS) / 2);
    let exitPos: [number, number] | null = null;
    if (exitCandidates.length > 0) {
      exitPos = exitCandidates[0];
    } else {
      // fallback: farthest floor tile
      let maxDist = 0;
      for (const [y, x] of floors) {
        const d = Math.abs(y - 1) + Math.abs(x - 1);
        if (d > maxDist) { maxDist = d; exitPos = [y, x]; }
      }
    }
    if (!exitPos) continue;
    grid[exitPos[0]][exitPos[1]] = "exit";

    // Remove exit from floor pool
    const remaining = floors.filter(([y, x]) => !(y === exitPos![0] && x === exitPos![1]));

    // Smart door placement: prefer corridor bottlenecks
    const doorCount = 2 + levelIdx;
    const bottlenecks: [number, number][] = [];
    for (const [y, x] of remaining) {
      if (grid[y][x] !== "floor") continue;
      const h = (grid[y]?.[x - 1] === "floor" || grid[y]?.[x - 1] === "key" || grid[y]?.[x - 1] === "chest") &&
                (grid[y]?.[x + 1] === "floor" || grid[y]?.[x + 1] === "key" || grid[y]?.[x + 1] === "chest") &&
                grid[y - 1]?.[x] === "wall" && grid[y + 1]?.[x] === "wall";
      const v = (grid[y - 1]?.[x] === "floor" || grid[y - 1]?.[x] === "key" || grid[y - 1]?.[x] === "chest") &&
                (grid[y + 1]?.[x] === "floor" || grid[y + 1]?.[x] === "key" || grid[y + 1]?.[x] === "chest") &&
                grid[y]?.[x - 1] === "wall" && grid[y]?.[x + 1] === "wall";
      if (h || v) bottlenecks.push([y, x]);
    }
    bottlenecks.sort(() => Math.random() - 0.5);

    let placed = 0;
    // Place doors from bottlenecks first
    for (let i = 0; i < Math.min(doorCount, bottlenecks.length); i++) {
      const [y, x] = bottlenecks[i];
      if (grid[y][x] === "floor") { grid[y][x] = "door"; placed++; }
    }
    // Fallback: random floor tiles for remaining doors
    let fi = 0;
    while (placed < doorCount && fi < remaining.length) {
      const [y, x] = remaining[fi++];
      if (grid[y][x] === "floor") { grid[y][x] = "door"; placed++; }
    }

    // Place keys, chests, spikes on remaining floor tiles
    const itemFloors = remaining.filter(([y, x]) => grid[y][x] === "floor");
    itemFloors.sort(() => Math.random() - 0.5);
    let ip = 0;
    for (let i = 0; i < cfg.keys && ip < itemFloors.length; i++) { const [y, x] = itemFloors[ip++]; grid[y][x] = "key"; }
    for (let i = 0; i < cfg.chests && ip < itemFloors.length; i++) { const [y, x] = itemFloors[ip++]; grid[y][x] = "chest"; }
    for (let i = 0; i < cfg.spikes && ip < itemFloors.length; i++) { const [y, x] = itemFloors[ip++]; grid[y][x] = "spike"; }

    // ── Winnability validation ──
    // Pass 1: BFS ignoring doors — all keys must be reachable
    const reachNoDoor = bfs(grid, 1, 1, false);
    // Pass 2: BFS with doors passable — exit must be reachable
    const reachWithDoor = bfs(grid, 1, 1, true);

    let allKeysReachable = true;
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++)
        if (grid[y][x] === "key" && !reachNoDoor[y][x]) allKeysReachable = false;

    if (!allKeysReachable || !reachWithDoor[exitPos[0]][exitPos[1]]) continue; // re-roll

    // Spawn monsters on floor tiles far from start
    const monsters: Monster[] = [];
    const monsterFloors = itemFloors.slice(ip).filter(([y, x]) => grid[y][x] === "floor" && (Math.abs(y - 1) + Math.abs(x - 1)) > 8);
    let mi = 0;
    for (let i = 0; i < cfg.slimes && mi < monsterFloors.length; i++, mi++) {
      monsters.push({ x: monsterFloors[mi][1], y: monsterFloors[mi][0], type: "slime", alive: true, moveTick: 0 });
    }
    for (let i = 0; i < cfg.ghosts && mi < monsterFloors.length; i++, mi++) {
      monsters.push({ x: monsterFloors[mi][1], y: monsterFloors[mi][0], type: "ghost", alive: true, moveTick: 0 });
    }

    return { grid, monsters };
  }

  // Fallback: open room (should never happen)
  const grid: Cell[][] = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) =>
      y === 0 || y === ROWS - 1 || x === 0 || x === COLS - 1 ? "wall" as Cell : "floor" as Cell
    )
  );
  grid[ROWS - 2][COLS - 2] = "exit";
  return { grid, monsters: [] };
}

export default function LootLabyrinthGame({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [won, setWon] = useState(false);
  const [score, setScore] = useState(0);
  const [floorReached, setFloorReached] = useState(1);
  const keysRef = useRef(new Set<string>());
  const stateRef = useRef<any>(null);

  const reset = () => { stateRef.current = null; setScore(0); setGameOver(false); setWon(false); setFloorReached(1); setStarted(false); };

  const init = useCallback(() => {
    const { grid, monsters } = generateMaze(0);
    return {
      px: 1, py: 1, hp: 5, score: 0, level: 1,
      keysHeld: 0, keysNeeded: LEVEL_CONFIGS[0].keys, grid, monsters,
      moveCooldown: 0, gameOver: false, won: false,
      revealed: Array.from({ length: ROWS }, () => Array(COLS).fill(false)),
      flashText: "", flashTimer: 0,
    };
  }, []);

  const dpadDown = useCallback((key: string) => keysRef.current.add(key), []);
  const dpadUp = useCallback((key: string) => keysRef.current.delete(key), []);

  useEffect(() => {
    if (!started || gameOver || won) return;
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
      if (s.level >= MAX_FLOORS) {
        s.score += 500;
        s.won = true;
        setScore(s.score);
        setFloorReached(s.level);
        setWon(true);
        playScore();
        onGameOver(s.score);
        return;
      }
      s.level++;
      setFloorReached(s.level);
      const cfg = LEVEL_CONFIGS[Math.min(s.level - 1, LEVEL_CONFIGS.length - 1)];
      const { grid, monsters } = generateMaze(s.level - 1);
      s.grid = grid; s.monsters = monsters;
      s.px = 1; s.py = 1; s.keysHeld = 0; s.keysNeeded = cfg.keys;
      s.revealed = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
      s.flashText = `FLOOR ${s.level}`;
      s.flashTimer = 90;
      playScore();
    };

    const die = () => {
      s.gameOver = true;
      setScore(s.score);
      setFloorReached(s.level);
      setGameOver(true);
      playGameOver();
      onGameOver(s.score);
    };

    const loop = () => {
      tick++;
      const keys = keysRef.current;

      if (s.flashTimer > 0) s.flashTimer--;

      if (!s.gameOver && !s.won) {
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
              if (cell === "spike") { s.hp--; playHit(); s.grid[ny][nx] = "floor"; if (s.hp <= 0) die(); }
              if (cell === "exit") { s.score += 100 * s.level; nextLevel(); }
            }
          }
        }

        // Monster AI
        for (const m of s.monsters) {
          if (!m.alive) continue;
          m.moveTick++;
          const speed = m.type === "slime" ? 20 : 12;
          if (m.moveTick >= speed) {
            m.moveTick = 0;
            if (m.type === "slime") {
              const dirs = [[0, 1], [0, -1], [1, 0], [-1, 0]].sort(() => Math.random() - 0.5);
              for (const [dy, dx] of dirs) {
                const nx = m.x + dx, ny = m.y + dy;
                if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS && s.grid[ny][nx] !== "wall") {
                  m.x = nx; m.y = ny; break;
                }
              }
            } else {
              const ddx = s.px - m.x, ddy = s.py - m.y;
              if (Math.abs(ddx) >= Math.abs(ddy)) {
                m.x += ddx > 0 ? 1 : -1;
              } else {
                m.y += ddy > 0 ? 1 : -1;
              }
              m.x = Math.max(0, Math.min(COLS - 1, m.x));
              m.y = Math.max(0, Math.min(ROWS - 1, m.y));
            }
          }
          if (m.x === s.px && m.y === s.py) {
            m.alive = false;
            s.hp--;
            playHit();
            if (s.hp <= 0) die();
          }
        }

        if (tick % 10 === 0) setScore(s.score);
      }

      // ─── RENDER ───
      ctx.fillStyle = "#0a0a0a"; ctx.fillRect(0, 0, W, H);

      const offX = (W - COLS * TILE) / 2, offY = (H - ROWS * TILE) / 2;
      ctx.save(); ctx.translate(offX, offY);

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

      // Render monsters
      for (const m of s.monsters) {
        if (!m.alive) continue;
        if (!s.revealed[m.y]?.[m.x]) continue;
        const mx = m.x * TILE, my = m.y * TILE;
        if (m.type === "slime") {
          ctx.fillStyle = "#4caf50";
          ctx.beginPath();
          ctx.arc(mx + TILE / 2, my + TILE / 2 + 2, TILE / 2 - 2, Math.PI, 0);
          ctx.fillRect(mx + 2, my + TILE / 2, TILE - 4, TILE / 2 - 2);
          ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.fillRect(mx + 5, my + 6, 3, 3);
          ctx.fillRect(mx + 12, my + 6, 3, 3);
          ctx.fillStyle = "#000";
          ctx.fillRect(mx + 6, my + 7, 2, 2);
          ctx.fillRect(mx + 13, my + 7, 2, 2);
        } else {
          ctx.globalAlpha = 0.7;
          ctx.fillStyle = "#ce93d8";
          ctx.beginPath();
          ctx.arc(mx + TILE / 2, my + TILE / 2 - 1, TILE / 2 - 2, Math.PI, 0);
          ctx.fillRect(mx + 2, my + TILE / 2 - 1, TILE - 4, TILE / 2);
          ctx.fill();
          for (let w = 0; w < 3; w++) {
            ctx.beginPath();
            ctx.arc(mx + 4 + w * 6, my + TILE - 2, 3, 0, Math.PI);
            ctx.fill();
          }
          ctx.fillStyle = "#fff";
          ctx.fillRect(mx + 5, my + 6, 4, 4);
          ctx.fillRect(mx + 12, my + 6, 4, 4);
          ctx.fillStyle = "#000";
          ctx.fillRect(mx + 6, my + 7, 2, 3);
          ctx.fillRect(mx + 13, my + 7, 2, 3);
          ctx.globalAlpha = 1;
        }
      }

      // torch light
      const tGrad = ctx.createRadialGradient(s.px * TILE + TILE / 2, s.py * TILE + TILE / 2, TILE, s.px * TILE + TILE / 2, s.py * TILE + TILE / 2, TILE * 5);
      tGrad.addColorStop(0, "rgba(255,200,100,0.08)");
      tGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = tGrad; ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);

      // darkness overlay
      const dGrad = ctx.createRadialGradient(s.px * TILE + TILE / 2, s.py * TILE + TILE / 2, TILE * 3, s.px * TILE + TILE / 2, s.py * TILE + TILE / 2, TILE * 6);
      dGrad.addColorStop(0, "rgba(0,0,0,0)");
      dGrad.addColorStop(1, "rgba(0,0,0,0.7)");
      ctx.fillStyle = dGrad; ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);

      // player
      const ppx = s.px * TILE, ppy = s.py * TILE;
      ctx.fillStyle = "#4fc3f7"; ctx.fillRect(ppx + 3, ppy + 2, TILE - 6, TILE - 4);
      ctx.fillStyle = "#fff"; ctx.fillRect(ppx + 5, ppy + 5, 3, 3); ctx.fillRect(ppx + 12, ppy + 5, 3, 3);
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
      for (const m of s.monsters) {
        if (!m.alive || !s.revealed[m.y]?.[m.x]) continue;
        ctx.fillStyle = m.type === "slime" ? "#4caf50" : "#ce93d8";
        ctx.fillRect(W - COLS * mm - 5 + m.x * mm, 7 + m.y * mm, mm, mm);
      }
      ctx.fillStyle = "#4fc3f7"; ctx.fillRect(W - COLS * mm - 5 + s.px * mm, 7 + s.py * mm, mm, mm);

      // HUD
      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, H - 28, W, 28);
      ctx.font = "bold 13px monospace";
      ctx.fillStyle = "#ef5350"; ctx.fillText(`♥ ${s.hp}`, 10, H - 9);
      ctx.fillStyle = "#ffd600"; ctx.fillText(`🔑 ${s.keysHeld}`, 70, H - 9);
      ctx.fillStyle = "#aaa"; ctx.fillText(`Floor ${s.level}/${MAX_FLOORS}`, 140, H - 9);
      ctx.fillStyle = "#fff"; ctx.fillText(`${s.score}pts`, W - 100, H - 9);

      // Floor transition flash
      if (s.flashTimer > 0) {
        const alpha = Math.min(1, s.flashTimer / 30);
        ctx.fillStyle = `rgba(0,0,0,${alpha * 0.7})`;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx.font = "bold 32px monospace";
        ctx.textAlign = "center";
        ctx.fillText(s.flashText, W / 2, H / 2);
        ctx.textAlign = "start";
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver, won, onGameOver, init]);

  const isPlaying = started && !gameOver && !won;
  const showStart = !started && !gameOver && !won;

  useSpaceStart(() => setStarted(true), showStart);

  // Attract screen: render a torch-lit preview maze before START
  useEffect(() => {
    if (!showStart) return;
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext("2d")!;
    const { grid } = generateMaze(0);
    let raf = 0, t = 0;
    const offX = (W - COLS * TILE) / 2, offY = (H - ROWS * TILE) / 2;
    const draw = () => {
      t++;
      ctx.fillStyle = "#0a0a0a"; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(offX, offY);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const px = x * TILE, py = y * TILE, cell = grid[y][x];
        if (cell === "wall") { ctx.fillStyle = "#3e2723"; ctx.fillRect(px, py, TILE, TILE); ctx.fillStyle = "#4e342e"; ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 4); }
        else { ctx.fillStyle = (x + y) % 2 === 0 ? "#1a1410" : "#1e1814"; ctx.fillRect(px, py, TILE, TILE); }
        if (cell === "key") { ctx.fillStyle = "#ffd600"; ctx.fillRect(px + 6, py + 4, 8, 4); ctx.fillRect(px + 6, py + 8, 3, 8); }
        if (cell === "chest") { ctx.fillStyle = "#8d6e63"; ctx.fillRect(px + 3, py + 6, TILE - 6, TILE - 8); ctx.fillStyle = "#ffd600"; ctx.fillRect(px + 8, py + 9, 4, 4); }
        if (cell === "door") { ctx.fillStyle = "#795548"; ctx.fillRect(px + 2, py + 1, TILE - 4, TILE - 2); }
        if (cell === "exit") { ctx.fillStyle = `hsl(${t * 2 % 360}, 70%, 60%)`; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4); }
      }
      // wandering torch
      const cx = (COLS * TILE) / 2 + Math.sin(t * 0.01) * 200, cy = (ROWS * TILE) / 2 + Math.cos(t * 0.013) * 120;
      const g = ctx.createRadialGradient(cx, cy, 30, cx, cy, 260);
      g.addColorStop(0, "rgba(255,190,90,0.12)"); g.addColorStop(0.5, "rgba(0,0,0,0.45)"); g.addColorStop(1, "rgba(0,0,0,0.85)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
      ctx.restore();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [showStart]);

  if (gameOver || won) return <GameOverScreen gameId="loot-labyrinth" score={score} isWin={won} statLine={`Floor ${floorReached}/${MAX_FLOORS}`} onRestart={reset} skipSave />;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-full max-w-[560px]">
        <canvas
          ref={canvasRef}
          width={W} height={H}
          className="rounded-lg border border-border w-full aspect-[4/3] bg-black touch-none"
        />
        {isPlaying && (
          <ControlHint
            controls="← → ↑ ↓ to move · Collect 🔑 · Find the exit"
            teslaControls="Scroll to move · Collect keys · Find the exit"
          />
        )}
        {showStart && (
          <motion.button
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            onClick={() => setStarted(true)}
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-lg bg-background/40 px-4 text-center"
          >
            <span className="font-display text-2xl sm:text-4xl text-neon-yellow tracking-wider drop-shadow-lg">LOOT LABYRINTH</span>
            <span className="text-xs sm:text-sm text-foreground/90 max-w-xs">
              3 floors. Grab keys, open doors, dodge spikes and monsters, find the exit.
            </span>
            <span className="min-h-11 inline-flex items-center rounded-lg bg-primary px-8 py-2 font-display text-primary-foreground shadow-lg animate-pulse">
              ▶ START
            </span>
            <span className="text-[10px] text-muted-foreground">Tap or press Space</span>
          </motion.button>
        )}
      </div>

      {won && (
        <div className="space-y-2 text-center">
          <p className="font-display text-2xl text-neon-green">🏆 LABYRINTH CONQUERED!</p>
          <p className="text-xs text-muted-foreground">All {MAX_FLOORS} floors cleared</p>
          <GameOverScreen gameId="loot-labyrinth" score={score} onRestart={reset} skipSave />
        </div>
      )}

      {gameOver && !won && (
        <div className="space-y-2 text-center">
          <p className="text-xs text-muted-foreground">Reached Floor {floorReached}/{MAX_FLOORS}</p>
          <GameOverScreen gameId="loot-labyrinth" score={score} onRestart={reset} skipSave />
        </div>
      )}

      {/* Mobile D-Pad */}
      {isPlaying && (
        <div className="grid grid-cols-3 gap-1 max-w-[220px] p-4 select-none">
          <div />
          <button
            className="bg-muted/60 backdrop-blur rounded-lg p-4 active:bg-primary/40 transition-colors flex items-center justify-center text-xl"
            onPointerDown={() => dpadDown("ArrowUp")}
            onPointerUp={() => dpadUp("ArrowUp")}
            onPointerLeave={() => dpadUp("ArrowUp")}
          >
            <ArrowUp className="w-6 h-6 text-foreground" />
          </button>
          <div />
          <button
            className="bg-muted/60 backdrop-blur rounded-lg p-4 active:bg-primary/40 transition-colors flex items-center justify-center text-xl"
            onPointerDown={() => dpadDown("ArrowLeft")}
            onPointerUp={() => dpadUp("ArrowLeft")}
            onPointerLeave={() => dpadUp("ArrowLeft")}
          >
            <ArrowLeft className="w-6 h-6 text-foreground" />
          </button>
          <div />
          <button
            className="bg-muted/60 backdrop-blur rounded-lg p-4 active:bg-primary/40 transition-colors flex items-center justify-center text-xl"
            onPointerDown={() => dpadDown("ArrowRight")}
            onPointerUp={() => dpadUp("ArrowRight")}
            onPointerLeave={() => dpadUp("ArrowRight")}
          >
            <ArrowRight className="w-6 h-6 text-foreground" />
          </button>
          <div />
          <button
            className="bg-muted/60 backdrop-blur rounded-lg p-4 active:bg-primary/40 transition-colors flex items-center justify-center text-xl"
            onPointerDown={() => dpadDown("ArrowDown")}
            onPointerUp={() => dpadUp("ArrowDown")}
            onPointerLeave={() => dpadUp("ArrowDown")}
          >
            <ArrowDown className="w-6 h-6 text-foreground" />
          </button>
          <div />
        </div>
      )}
    </div>
  );
}
