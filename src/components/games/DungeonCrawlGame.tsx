import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";
import { useIsMobile } from "@/hooks/use-mobile";
import dungeonCrawlHero from "@/assets/dungeon-crawl-hero.jpg";

const haptic = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* noop */ } };

const W = 480, H = 360;
const TILE = 24;
const COLS = Math.floor(W / TILE), ROWS = Math.floor(H / TILE);

type Tile = "wall" | "floor" | "door" | "chest" | "stairs";
type Dir = "up" | "down" | "left" | "right";
interface Enemy { x: number; y: number; hp: number; maxHp: number; type: "skeleton" | "bat" | "slime"; dir: Dir; cooldown: number; }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; }

function generateDungeon(level: number): { map: Tile[][]; startX: number; startY: number; enemies: Enemy[] } {
  const map: Tile[][] = Array.from({ length: ROWS }, () => Array(COLS).fill("wall"));
  const rooms: { x: number; y: number; w: number; h: number }[] = [];
  const numRooms = 4 + Math.min(level, 6);

  for (let i = 0; i < numRooms * 3; i++) {
    const w = 3 + Math.floor(Math.random() * 4);
    const h = 3 + Math.floor(Math.random() * 3);
    const x = 1 + Math.floor(Math.random() * (COLS - w - 2));
    const y = 1 + Math.floor(Math.random() * (ROWS - h - 2));
    if (rooms.some(r => x < r.x + r.w + 1 && x + w + 1 > r.x && y < r.y + r.h + 1 && y + h + 1 > r.y)) continue;
    rooms.push({ x, y, w, h });
    for (let ry = y; ry < y + h; ry++) for (let rx = x; rx < x + w; rx++) map[ry][rx] = "floor";
    if (rooms.length >= numRooms) break;
  }

  // corridors
  for (let i = 1; i < rooms.length; i++) {
    const a = rooms[i - 1], b = rooms[i];
    const ax = Math.floor(a.x + a.w / 2), ay = Math.floor(a.y + a.h / 2);
    const bx = Math.floor(b.x + b.w / 2), by = Math.floor(b.y + b.h / 2);
    let cx = ax, cy = ay;
    while (cx !== bx) { if (cy >= 0 && cy < ROWS && cx >= 0 && cx < COLS) map[cy][cx] = "floor"; cx += cx < bx ? 1 : -1; }
    while (cy !== by) { if (cy >= 0 && cy < ROWS && cx >= 0 && cx < COLS) map[cy][cx] = "floor"; cy += cy < by ? 1 : -1; }
  }

  // place chest and stairs in last rooms
  if (rooms.length > 2) {
    const cr = rooms[Math.floor(rooms.length / 2)];
    map[cr.y + 1][cr.x + 1] = "chest";
  }
  const last = rooms[rooms.length - 1];
  map[last.y + 1][last.x + 1] = "stairs";

  const first = rooms[0];
  const startX = first.x + 1, startY = first.y + 1;

  // enemies
  const enemies: Enemy[] = [];
  const types: Enemy["type"][] = ["skeleton", "bat", "slime"];
  for (let i = 1; i < rooms.length - 1; i++) {
    const r = rooms[i];
    const count = 1 + Math.floor(Math.random() * Math.min(level, 3));
    for (let j = 0; j < count; j++) {
      const ex = r.x + 1 + Math.floor(Math.random() * (r.w - 2));
      const ey = r.y + 1 + Math.floor(Math.random() * (r.h - 2));
      if (map[ey]?.[ex] === "floor") {
        const t = types[Math.floor(Math.random() * types.length)];
        const hp = t === "skeleton" ? 3 + level : t === "bat" ? 2 : 2 + level;
        enemies.push({ x: ex, y: ey, hp, maxHp: hp, type: t, dir: "down", cooldown: 0 });
      }
    }
  }

  return { map, startX, startY, enemies };
}

const COLORS = {
  wall: "#2d1b4e",
  wallTop: "#3d2b5e",
  floor: "#4a3728",
  floorAlt: "#3e2e22",
  door: "#8b6914",
  chest: "#daa520",
  stairs: "#6af",
  player: "#4fc3f7",
  skeleton: "#d4c4a8",
  bat: "#9c27b0",
  slime: "#4caf50",
  hp: "#ef5350",
  xp: "#ffd600",
};

export default function DungeonCrawlGame({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const keysRef = useRef(new Set<string>());
  const stateRef = useRef<any>(null);
  const isMobile = useIsMobile();
  const showTouchControls = typeof window !== "undefined" && (isMobile || ("ontouchstart" in window));

  const pressKey = useCallback((k: string, attack = false) => {
    keysRef.current.add(k);
    haptic(attack ? 20 : 8);
  }, []);
  const releaseKey = useCallback((k: string) => {
    keysRef.current.delete(k);
  }, []);

  const reset = () => { stateRef.current = null; setScore(0); setGameOver(false); setStarted(false); };

  const initState = useCallback(() => {
    const { map, startX, startY, enemies } = generateDungeon(1);
    return {
      px: startX, py: startY, hp: 10, maxHp: 10, xp: 0, level: 1, score: 0,
      map, enemies, particles: [] as Particle[], attackCooldown: 0, moveCooldown: 0,
      facing: "right" as Dir, chestsOpened: 0, gameOver: false, flash: 0,
    };
  }, []);

  useEffect(() => {
    if (!started || gameOver) return;
    if (!stateRef.current) stateRef.current = initState();
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    const s = stateRef.current;

    const kd = (e: KeyboardEvent) => { keysRef.current.add(e.key); e.preventDefault(); };
    const ku = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);

    let raf: number;
    let tick = 0;

    const spawnParticles = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) {
        s.particles.push({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, life: 20 + Math.random() * 15, color });
      }
    };

    const nextLevel = () => {
      s.level++;
      const { map, startX, startY, enemies } = generateDungeon(s.level);
      s.map = map; s.px = startX; s.py = startY; s.enemies = enemies;
      playScore();
    };

    const loop = () => {
      tick++;
      const keys = keysRef.current;

      if (!s.gameOver) {
        // movement
        if (s.moveCooldown > 0) s.moveCooldown--;
        if (s.moveCooldown === 0) {
          let dx = 0, dy = 0;
          if (keys.has("ArrowUp") || keys.has("w")) { dy = -1; s.facing = "up"; }
          else if (keys.has("ArrowDown") || keys.has("s")) { dy = 1; s.facing = "down"; }
          else if (keys.has("ArrowLeft") || keys.has("a")) { dx = -1; s.facing = "left"; }
          else if (keys.has("ArrowRight") || keys.has("d")) { dx = 1; s.facing = "right"; }

          if (dx || dy) {
            const nx = s.px + dx, ny = s.py + dy;
            if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && s.map[ny][nx] !== "wall") {
              s.px = nx; s.py = ny; s.moveCooldown = 6;

              if (s.map[ny][nx] === "chest") {
                s.map[ny][nx] = "floor";
                s.chestsOpened++;
                const heal = 2 + s.level;
                s.hp = Math.min(s.maxHp, s.hp + heal);
                s.score += 50;
                spawnParticles(nx, ny, COLORS.chest, 12);
                playScore();
              }
              if (s.map[ny][nx] === "stairs") {
                s.score += 100 * s.level;
                nextLevel();
              }
            }
          }
        }

        // attack
        if (s.attackCooldown > 0) s.attackCooldown--;
        if (keys.has(" ") && s.attackCooldown === 0) {
          s.attackCooldown = 12;
          const ad = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[s.facing];
          const ax = s.px + ad[0], ay = s.py + ad[1];
          spawnParticles(ax, ay, "#fff", 5);
          s.enemies = s.enemies.filter((e: Enemy) => {
            if (e.x === ax && e.y === ay) {
              e.hp -= 1 + Math.floor(s.level / 3);
              spawnParticles(e.x, e.y, COLORS.hp, 4);
              playHit();
              if (e.hp <= 0) {
                s.xp += 10;
                s.score += 25 * s.level;
                spawnParticles(e.x, e.y, e.type === "skeleton" ? COLORS.skeleton : e.type === "bat" ? COLORS.bat : COLORS.slime, 15);
                if (s.xp >= s.level * 30) { s.xp = 0; s.level; s.maxHp += 2; s.hp = s.maxHp; }
                return false;
              }
            }
            return true;
          });
        }

        // enemy AI
        if (tick % 15 === 0) {
          s.enemies.forEach((e: Enemy) => {
            const dist = Math.abs(e.x - s.px) + Math.abs(e.y - s.py);
            if (dist <= (e.type === "bat" ? 8 : 5)) {
              let dx = Math.sign(s.px - e.x), dy = Math.sign(s.py - e.y);
              if (e.type === "bat" && Math.random() > 0.5) { const t = dx; dx = dy; dy = t; }
              const nx = e.x + dx, ny = e.y + dy;
              if (nx === s.px && ny === s.py) {
                s.hp -= e.type === "skeleton" ? 2 : 1;
                s.flash = 8;
                playHit();
                if (s.hp <= 0) {
                  s.gameOver = true;
                  setScore(s.score);
                  setGameOver(true);
                  playGameOver();
                  onGameOver(s.score);
                }
              } else if (s.map[ny]?.[nx] === "floor") {
                e.x = nx; e.y = ny;
              }
            }
          });
        }

        s.score += 1;
        if (tick % 10 === 0) setScore(s.score);
      }

      // particles
      s.particles = s.particles.filter((p: Particle) => { p.x += p.vx; p.y += p.vy; p.life--; p.vy += 0.1; return p.life > 0; });

      // ─── RENDER ───
      ctx.fillStyle = "#0d0d0d";
      ctx.fillRect(0, 0, W, H);

      // camera offset to center on player
      const camX = Math.max(0, Math.min(s.px * TILE - W / 2 + TILE / 2, COLS * TILE - W));
      const camY = Math.max(0, Math.min(s.py * TILE - H / 2 + TILE / 2, ROWS * TILE - H));
      ctx.save();
      ctx.translate(-camX, -camY);

      // draw tiles
      const sx = Math.max(0, Math.floor(camX / TILE) - 1);
      const sy = Math.max(0, Math.floor(camY / TILE) - 1);
      const ex = Math.min(COLS, Math.ceil((camX + W) / TILE) + 1);
      const ey = Math.min(ROWS, Math.ceil((camY + H) / TILE) + 1);

      for (let y = sy; y < ey; y++) {
        for (let x = sx; x < ex; x++) {
          const t = s.map[y]?.[x];
          const px = x * TILE, py = y * TILE;
          if (t === "wall") {
            ctx.fillStyle = COLORS.wall;
            ctx.fillRect(px, py, TILE, TILE);
            ctx.fillStyle = COLORS.wallTop;
            ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 8);
          } else if (t === "floor") {
            ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.floor : COLORS.floorAlt;
            ctx.fillRect(px, py, TILE, TILE);
          } else if (t === "chest") {
            ctx.fillStyle = COLORS.floor; ctx.fillRect(px, py, TILE, TILE);
            ctx.fillStyle = COLORS.chest;
            ctx.fillRect(px + 4, py + 6, TILE - 8, TILE - 10);
            ctx.fillStyle = "#b8860b";
            ctx.fillRect(px + 8, py + 10, TILE - 16, 4);
          } else if (t === "stairs") {
            ctx.fillStyle = COLORS.floor; ctx.fillRect(px, py, TILE, TILE);
            ctx.fillStyle = COLORS.stairs;
            for (let i = 0; i < 4; i++) ctx.fillRect(px + 3 + i * 2, py + 4 + i * 4, TILE - 6 - i * 4, 3);
          }
        }
      }

      // fog of war
      const fogGrad = ctx.createRadialGradient(s.px * TILE + TILE / 2, s.py * TILE + TILE / 2, TILE * 2, s.px * TILE + TILE / 2, s.py * TILE + TILE / 2, TILE * 6);
      fogGrad.addColorStop(0, "rgba(0,0,0,0)");
      fogGrad.addColorStop(1, "rgba(0,0,0,0.85)");
      ctx.fillStyle = fogGrad;
      ctx.fillRect(camX, camY, W, H);

      // enemies
      s.enemies.forEach((e: Enemy) => {
        const ex = e.x * TILE, ey = e.y * TILE;
        const c = e.type === "skeleton" ? COLORS.skeleton : e.type === "bat" ? COLORS.bat : COLORS.slime;
        ctx.fillStyle = c;
        if (e.type === "slime") {
          ctx.beginPath();
          ctx.ellipse(ex + TILE / 2, ey + TILE - 4, 8, 6 + Math.sin(tick * 0.1) * 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.fillRect(ex + 7, ey + 10, 3, 3); ctx.fillRect(ex + 14, ey + 10, 3, 3);
        } else if (e.type === "bat") {
          const wing = Math.sin(tick * 0.3) * 4;
          ctx.fillRect(ex + 4 - wing, ey + 8, 6, 3);
          ctx.fillRect(ex + 14 + wing, ey + 8, 6, 3);
          ctx.fillRect(ex + 8, ey + 6, 8, 8);
          ctx.fillStyle = "#ff1744"; ctx.fillRect(ex + 9, ey + 9, 2, 2); ctx.fillRect(ex + 13, ey + 9, 2, 2);
        } else {
          // skeleton
          ctx.fillRect(ex + 6, ey + 4, 12, 12);
          ctx.fillRect(ex + 8, ey + 16, 8, 4);
          ctx.fillStyle = "#1a1a1a"; ctx.fillRect(ex + 8, ey + 8, 3, 3); ctx.fillRect(ex + 13, ey + 8, 3, 3);
          ctx.fillRect(ex + 10, ey + 12, 4, 2);
        }
        // hp bar
        if (e.hp < e.maxHp) {
          ctx.fillStyle = "#333"; ctx.fillRect(ex + 2, ey, TILE - 4, 3);
          ctx.fillStyle = COLORS.hp; ctx.fillRect(ex + 2, ey, (TILE - 4) * (e.hp / e.maxHp), 3);
        }
      });

      // player
      const ppx = s.px * TILE, ppy = s.py * TILE;
      if (s.flash > 0) { s.flash--; ctx.globalAlpha = tick % 2 === 0 ? 0.4 : 1; }
      ctx.fillStyle = COLORS.player;
      ctx.fillRect(ppx + 4, ppy + 2, 16, 18);
      ctx.fillStyle = "#fff";
      const eyeOff = s.facing === "left" ? -2 : s.facing === "right" ? 2 : 0;
      ctx.fillRect(ppx + 7 + eyeOff, ppy + 7, 3, 3);
      ctx.fillRect(ppx + 14 + eyeOff, ppy + 7, 3, 3);
      // sword
      ctx.fillStyle = "#ccc";
      if (s.facing === "right") ctx.fillRect(ppx + 20, ppy + 8, 8, 3);
      else if (s.facing === "left") ctx.fillRect(ppx - 4, ppy + 8, 8, 3);
      else if (s.facing === "up") ctx.fillRect(ppx + 10, ppy - 6, 3, 8);
      else ctx.fillRect(ppx + 10, ppy + 20, 3, 8);
      ctx.globalAlpha = 1;

      // attack flash
      if (s.attackCooldown > 8) {
        const ad = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[s.facing];
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.fillRect((s.px + ad[0]) * TILE, (s.py + ad[1]) * TILE, TILE, TILE);
      }

      // particles
      s.particles.forEach((p: Particle) => {
        ctx.globalAlpha = p.life / 30;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 3, 3);
      });
      ctx.globalAlpha = 1;

      ctx.restore();

      // HUD
      ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(0, 0, W, 28);
      ctx.fillStyle = "#ef5350"; ctx.font = "bold 12px monospace";
      ctx.fillText(`♥ ${s.hp}/${s.maxHp}`, 8, 18);
      ctx.fillStyle = COLORS.xp; ctx.fillText(`XP ${s.xp}/${s.level * 30}`, 100, 18);
      ctx.fillStyle = "#fff"; ctx.fillText(`Floor ${s.level}`, 210, 18);
      ctx.fillStyle = "#aaa"; ctx.fillText(`${s.score}pts`, W - 80, 18);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver, onGameOver, initState]);

  // Touch button helpers — bind to both touch + mouse so it works on hybrid devices
  const touchProps = (key: string, attack = false) => ({
    onTouchStart: (e: React.TouchEvent) => { e.preventDefault(); pressKey(key, attack); },
    onTouchEnd: (e: React.TouchEvent) => { e.preventDefault(); releaseKey(key); },
    onTouchCancel: (e: React.TouchEvent) => { e.preventDefault(); releaseKey(key); },
    onMouseDown: () => pressKey(key, attack),
    onMouseUp: () => releaseKey(key),
    onMouseLeave: () => releaseKey(key),
  });

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="relative w-full max-w-[560px] touch-none">
        <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full aspect-[4/3] bg-black block" />
        {!started && !gameOver && (
          <img
            src={dungeonCrawlHero}
            alt="Dungeon Crawl"
            className="absolute inset-0 w-full h-full object-cover rounded-lg pointer-events-none"
          />
        )}
      </div>
      {started && !gameOver && showTouchControls && (
        <div className="w-full max-w-[560px] flex items-center justify-between gap-4 px-2 select-none">
          {/* D-pad */}
          <div className="grid grid-cols-3 grid-rows-3 gap-1" style={{ width: 168, height: 168 }}>
            <div />
            <button
              {...touchProps("ArrowUp")}
              className="rounded-md bg-background/40 backdrop-blur-sm border border-neon-cyan/60 text-neon-cyan font-display text-xl active:bg-neon-cyan/30 active:scale-95 transition-transform"
              aria-label="Move up"
            >↑</button>
            <div />
            <button
              {...touchProps("ArrowLeft")}
              className="rounded-md bg-background/40 backdrop-blur-sm border border-neon-cyan/60 text-neon-cyan font-display text-xl active:bg-neon-cyan/30 active:scale-95 transition-transform"
              aria-label="Move left"
            >←</button>
            <div />
            <button
              {...touchProps("ArrowRight")}
              className="rounded-md bg-background/40 backdrop-blur-sm border border-neon-cyan/60 text-neon-cyan font-display text-xl active:bg-neon-cyan/30 active:scale-95 transition-transform"
              aria-label="Move right"
            >→</button>
            <div />
            <button
              {...touchProps("ArrowDown")}
              className="rounded-md bg-background/40 backdrop-blur-sm border border-neon-cyan/60 text-neon-cyan font-display text-xl active:bg-neon-cyan/30 active:scale-95 transition-transform"
              aria-label="Move down"
            >↓</button>
            <div />
          </div>
          {/* Attack */}
          <button
            {...touchProps(" ", true)}
            className="w-20 h-20 rounded-full bg-background/40 backdrop-blur-sm border-2 border-neon-magenta text-neon-magenta font-display text-xs tracking-wider active:bg-neon-magenta/40 active:scale-90 transition-transform shadow-[0_0_20px_hsl(var(--neon-magenta)/0.5)]"
            aria-label="Attack"
          >⚔️<br/>ATK</button>
        </div>
      )}
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">
            {showTouchControls ? "Tap D-pad to move, ATK to attack. Find the stairs! ⚔️" : "Arrow keys / WASD to move, SPACE to attack. Find the stairs! ⚔️"}
          </p>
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
