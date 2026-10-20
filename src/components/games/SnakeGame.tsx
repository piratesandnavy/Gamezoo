import { useState, useEffect, useRef, useCallback } from "react";
import type { GameComponentProps } from "@/pages/GamePage";
import GameOverScreen from "@/components/games/GameOverScreen";
import { getDragonBuffs } from '@/lib/dragon-buffs';
import ControlHint from "@/components/games/ControlHint";
import ScorePop from "@/components/games/ScorePop";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useScreenShake } from "@/hooks/use-screen-shake";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { playSnakeEat, playSnakeTurn, playDangerPulse, playPowerUp, playCombo, playGameOver } from "@/lib/game-sounds";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";

const SIZE = 15;
const CELL_COLORS = {
  bg: "hsl(230, 25%, 7%)",
  grid: "hsl(230, 20%, 12%)",
  snakeHead: "hsl(150, 100%, 50%)",
  snakeTail: "hsl(150, 80%, 18%)",
  food: "hsl(50, 100%, 55%)",
  golden: "hsl(45, 100%, 60%)",
  slowFruit: "hsl(210, 100%, 60%)",
  dangerBorder: "hsla(0, 84%, 60%, 0.4)",
  wallWarning: "hsla(0, 84%, 60%, 0.15)",
};

type FoodType = "normal" | "golden" | "slow";
interface Pos { x: number; y: number }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }
type GoreType = "chunk" | "eye" | "blood" | "goop" | "face";
interface GoreParticle { x: number; y: number; vx: number; vy: number; rot: number; rotSpeed: number; size: number; color: string; type: GoreType; life: number; stuck: boolean }
interface Splat { x: number; y: number; size: number; color: string; life: number }

function randomFood(snake: Pos[]): Pos {
  let pos: Pos;
  const set = new Set(snake.map(s => `${s.x},${s.y}`));
  do { pos = { x: Math.floor(Math.random() * SIZE), y: Math.floor(Math.random() * SIZE) }; }
  while (set.has(`${pos.x},${pos.y}`));
  return pos;
}

function getFoodType(eatCount: number): FoodType {
  if (eatCount > 0 && eatCount % 10 === 0) return "slow";
  if (eatCount > 0 && eatCount % 5 === 0) return "golden";
  return "normal";
}

export default function SnakeGame({ gameId, onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const animFrameRef = useRef(0);
  const lastTickRef = useRef(0);
  const particlesRef = useRef<Particle[]>([]);
  const deathParticlesRef = useRef<{ particles: GoreParticle[]; splats: Splat[]; life: number; flash: number } | null>(null);

  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);

  // Game state refs (avoiding re-renders for game loop)
  const snakeRef = useRef<Pos[]>([{ x: 7, y: 7 }]);
  const dirRef = useRef<Pos>({ x: 1, y: 0 });
  const nextDirRef = useRef<Pos>({ x: 1, y: 0 });
  const foodRef = useRef<Pos>({ x: 10, y: 7 }); // first food directly in path
  const foodTypeRef = useRef<FoodType>("normal");
  const scoreRef = useRef(0);
  const eatCountRef = useRef(0);
  const comboRef = useRef(0);
  const movesSinceFoodRef = useRef(0);
  const bestComboRef = useRef(0);
  const speedBonusRef = useRef(0);
  const slowModeRef = useRef(0); // ticks remaining for slow mode
  const gameOverRef = useRef(false);
  const startedRef = useRef(false);
  const foodPulseRef = useRef(0);
  const tickCountRef = useRef(0);
  const dangerPulseTimerRef = useRef(0);

  const { shakeClass } = useScreenShake();
  const difficulty = useDifficulty(score, baseDifficulty);
  const baseSpeed = 200;

  const getSpeed = useCallback(() => {
    const bonus = speedBonusRef.current;
    const slow = slowModeRef.current > 0 ? 0.6 : 1;
    // First 5 ticks: 60% speed
    const earlyBonus = tickCountRef.current < 5 ? 0.6 : 1;
    return Math.max(60, (baseSpeed - bonus) / difficulty.speedMultiplier / slow / earlyBonus);
  }, [difficulty.speedMultiplier]);

  // Swipe gesture support
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const spawnEatParticles = useCallback((pos: Pos, color: string) => {
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.5;
      particlesRef.current.push({
        x: pos.x + 0.5, y: pos.y + 0.5,
        vx: Math.cos(angle) * (1.5 + Math.random()), vy: Math.sin(angle) * (1.5 + Math.random()),
        life: 1, color, size: 2 + Math.random() * 2,
      });
    }
  }, []);

  const drawGame = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const cellW = w / SIZE;
    const cellH = h / SIZE;
    const snake = snakeRef.current;
    const food = foodRef.current;
    const fillPct = snake.length / (SIZE * SIZE);

    // Background
    ctx.fillStyle = CELL_COLORS.bg;
    ctx.fillRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = CELL_COLORS.grid;
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= SIZE; i++) {
      ctx.beginPath(); ctx.moveTo(i * cellW, 0); ctx.lineTo(i * cellW, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * cellH); ctx.lineTo(w, i * cellH); ctx.stroke();
    }

    // Danger border pulse when filling board
    if (fillPct > 0.5) {
      const intensity = Math.min(1, (fillPct - 0.5) * 4);
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() / 200);
      ctx.strokeStyle = `hsla(0, 84%, 60%, ${intensity * pulse * 0.5})`;
      ctx.lineWidth = 3 + intensity * 3;
      ctx.strokeRect(1, 1, w - 2, h - 2);
    }

    // Near-wall warning: tint edge cells when head is 1 cell from wall
    const head = snake[0];
    if (head) {
      const warningAlpha = 0.12;
      if (head.x === 0) { ctx.fillStyle = CELL_COLORS.wallWarning; ctx.fillRect(0, 0, cellW, h); }
      if (head.x === SIZE - 1) { ctx.fillStyle = CELL_COLORS.wallWarning; ctx.fillRect((SIZE - 1) * cellW, 0, cellW, h); }
      if (head.y === 0) { ctx.fillStyle = CELL_COLORS.wallWarning; ctx.fillRect(0, 0, w, cellH); }
      if (head.y === SIZE - 1) { ctx.fillStyle = CELL_COLORS.wallWarning; ctx.fillRect(0, (SIZE - 1) * cellH, w, cellH); }
    }

    // Food with pulse animation
    foodPulseRef.current += 0.05;
    const pulse = 1 + 0.15 * Math.sin(foodPulseRef.current);
    const ft = foodTypeRef.current;
    const foodColor = ft === "golden" ? CELL_COLORS.golden : ft === "slow" ? CELL_COLORS.slowFruit : CELL_COLORS.food;
    const foodCx = (food.x + 0.5) * cellW;
    const foodCy = (food.y + 0.5) * cellH;
    const foodR = cellW * 0.35 * pulse;

    // Food glow
    const grad = ctx.createRadialGradient(foodCx, foodCy, 0, foodCx, foodCy, foodR * 2.5);
    grad.addColorStop(0, foodColor);
    grad.addColorStop(1, "transparent");
    ctx.fillStyle = grad;
    ctx.fillRect(foodCx - foodR * 2.5, foodCy - foodR * 2.5, foodR * 5, foodR * 5);

    ctx.fillStyle = foodColor;
    ctx.beginPath();
    ctx.arc(foodCx, foodCy, foodR, 0, Math.PI * 2);
    ctx.fill();

    // Snake body with gradient
    for (let i = snake.length - 1; i >= 0; i--) {
      const s = snake[i];
      const t = snake.length > 1 ? i / (snake.length - 1) : 0;
      // Lerp from tail color to head color
      const lightness = 18 + t * 32; // 18% (dark) → 50% (bright)
      const saturation = 80 + t * 20;
      ctx.fillStyle = `hsl(150, ${saturation}%, ${lightness}%)`;

      const pad = i === 0 ? 0.5 : 1;
      ctx.beginPath();
      ctx.roundRect(s.x * cellW + pad, s.y * cellH + pad, cellW - pad * 2, cellH - pad * 2, 3);
      ctx.fill();
    }

    // Snake eye (two dots on head showing direction)
    if (head) {
      const dir = dirRef.current;
      ctx.fillStyle = CELL_COLORS.bg;
      const hcx = (head.x + 0.5) * cellW;
      const hcy = (head.y + 0.5) * cellH;
      const eyeOff = cellW * 0.18;
      const eyeR = cellW * 0.08;
      if (dir.x !== 0) {
        // Moving horizontally — eyes on top/bottom of travel direction side
        const ex = hcx + dir.x * eyeOff * 0.8;
        ctx.beginPath(); ctx.arc(ex, hcy - eyeOff, eyeR, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(ex, hcy + eyeOff, eyeR, 0, Math.PI * 2); ctx.fill();
      } else {
        const ey = hcy + dir.y * eyeOff * 0.8;
        ctx.beginPath(); ctx.arc(hcx - eyeOff, ey, eyeR, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(hcx + eyeOff, ey, eyeR, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Particles
    const dt = 1 / 60;
    particlesRef.current = particlesRef.current.filter(p => {
      p.x += p.vx * dt * 8;
      p.y += p.vy * dt * 8;
      p.life -= dt * 2;
      if (p.life <= 0) return false;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x * cellW, p.y * cellH, p.size, 0, Math.PI * 2);
      ctx.fill();
      return true;
    });
    ctx.globalAlpha = 1;

    // Death explosion gore system
    const dp = deathParticlesRef.current;
    if (dp && dp.life > 0) {
      dp.life -= dt * 0.5; // slower fade — ~2s total
      dp.flash = Math.max(0, dp.flash - dt * 3);

      // Draw splat stains first (underneath)
      for (const sp of dp.splats) {
        sp.life -= dt * 0.3;
        if (sp.life <= 0) continue;
        ctx.globalAlpha = Math.max(0, sp.life * 0.6);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x * cellW, sp.y * cellH, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Update & draw gore particles
      const GRAVITY = 12;
      for (const g of dp.particles) {
        if (g.stuck) {
          // stuck particles just fade
          ctx.globalAlpha = Math.max(0, g.life * dp.life);
          ctx.fillStyle = g.color;
          ctx.beginPath();
          ctx.arc(g.x * cellW, g.y * cellH, g.size, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        g.vy += GRAVITY * dt; // gravity
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.rot += g.rotSpeed * dt;
        g.life -= dt * 0.4;

        // Bounce off walls
        if (g.x < 0.2) { g.x = 0.2; g.vx = Math.abs(g.vx) * 0.6; dp.splats.push({ x: 0.3, y: g.y, size: g.size * 1.5, color: g.color, life: 1 }); }
        if (g.x > SIZE - 0.2) { g.x = SIZE - 0.2; g.vx = -Math.abs(g.vx) * 0.6; dp.splats.push({ x: SIZE - 0.3, y: g.y, size: g.size * 1.5, color: g.color, life: 1 }); }
        if (g.y < 0.2) { g.y = 0.2; g.vy = Math.abs(g.vy) * 0.5; }
        if (g.y > SIZE - 0.2) {
          g.y = SIZE - 0.2;
          if (Math.abs(g.vy) < 1.5) { g.stuck = true; g.vy = 0; g.vx = 0; }
          else { g.vy = -Math.abs(g.vy) * 0.4; }
          dp.splats.push({ x: g.x, y: SIZE - 0.1, size: g.size * 2, color: g.color, life: 1 });
        }

        ctx.globalAlpha = Math.max(0, Math.min(1, g.life * dp.life * 1.5));
        ctx.save();
        ctx.translate(g.x * cellW, g.y * cellH);
        ctx.rotate(g.rot);

        if (g.type === "eye") {
          // Eyeball: white circle + black pupil
          ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(0, 0, g.size, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#111";
          ctx.beginPath(); ctx.arc(g.size * 0.3, 0, g.size * 0.45, 0, Math.PI * 2); ctx.fill();
        } else if (g.type === "face") {
          // Dead face chunk
          ctx.fillStyle = g.color;
          const hs = g.size;
          ctx.fillRect(-hs, -hs, hs * 2, hs * 2);
          ctx.fillStyle = "#111";
          ctx.font = `bold ${Math.round(hs * 1.4)}px monospace`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("X_X", 0, 0);
        } else if (g.type === "blood") {
          // Blood drop
          ctx.fillStyle = g.color;
          ctx.beginPath(); ctx.arc(0, 0, g.size, 0, Math.PI * 2); ctx.fill();
        } else if (g.type === "goop") {
          // Green goop drip
          ctx.fillStyle = g.color;
          ctx.beginPath(); ctx.arc(0, 0, g.size, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(-g.size * 0.3, -g.size, g.size * 0.6, g.size * 2);
        } else {
          // Chunk: rotated rectangle
          ctx.fillStyle = g.color;
          ctx.fillRect(-g.size, -g.size * 0.5, g.size * 2, g.size);
        }
        ctx.restore();
      }

      // Red flash overlay
      if (dp.flash > 0) {
        ctx.globalAlpha = dp.flash * 0.35;
        ctx.fillStyle = "hsl(0, 100%, 40%)";
        ctx.fillRect(0, 0, w, h);
      }
      ctx.globalAlpha = 1;
    }

    // Combo display
    if (comboRef.current >= 2 && !gameOverRef.current) {
      const comboSize = Math.min(32, 16 + comboRef.current * 2);
      ctx.fillStyle = `hsl(50, 100%, 55%)`;
      ctx.font = `bold ${comboSize}px Orbitron, monospace`;
      ctx.textAlign = "center";
      ctx.globalAlpha = 0.9;
      ctx.fillText(`×${comboRef.current} COMBO!`, w / 2, h * 0.15);
      ctx.globalAlpha = 1;
    }
  }, []);

  // Main game loop
  useEffect(() => {
    if (!started || gameOver) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const c = canvas.getContext("2d");
    if (!c) return;

    let running = true;
    lastTickRef.current = performance.now();

    const loop = (now: number) => {
      if (!running) return;

      const speed = getSpeed();
      const elapsed = now - lastTickRef.current;

      if (elapsed >= speed) {
        lastTickRef.current = now;
        // --- GAME TICK ---
        const snake = snakeRef.current;
        const dir = nextDirRef.current;
        dirRef.current = dir;
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

        // Collision check
        if (head.x < 0 || head.x >= SIZE || head.y < 0 || head.y >= SIZE ||
            snake.some(p => p.x === head.x && p.y === head.y)) {
          // Death!
          gameOverRef.current = true;
          // Spawn gory death explosion
          const goreParticles: GoreParticle[] = [];
          const goreSplats: Splat[] = [];
          const headPos = snake[0];

          // Spawn chunks from each segment (4-6 per segment)
          for (const seg of snake) {
            const count = 4 + Math.floor(Math.random() * 3);
            for (let j = 0; j < count; j++) {
              const angle = Math.random() * Math.PI * 2;
              const speed = 3 + Math.random() * 8;
              const awayX = (seg.x - headPos.x) * 0.4;
              const awayY = (seg.y - headPos.y) * 0.4;
              goreParticles.push({
                x: seg.x + 0.5, y: seg.y + 0.5,
                vx: Math.cos(angle) * speed + awayX,
                vy: Math.sin(angle) * speed + awayY - 3,
                rot: Math.random() * Math.PI * 2,
                rotSpeed: (Math.random() - 0.5) * 15,
                size: 2 + Math.random() * 4,
                color: `hsl(150, ${60 + Math.random() * 40}%, ${20 + Math.random() * 30}%)`,
                type: "chunk", life: 1, stuck: false,
              });
            }
          }

          // Blood splats from head impact (15-20)
          for (let i = 0; i < 18; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 5 + Math.random() * 10;
            goreParticles.push({
              x: headPos.x + 0.5, y: headPos.y + 0.5,
              vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 4,
              rot: 0, rotSpeed: 0,
              size: 2 + Math.random() * 3,
              color: `hsl(${Math.random() > 0.5 ? 0 : 350}, ${80 + Math.random() * 20}%, ${25 + Math.random() * 20}%)`,
              type: "blood", life: 1, stuck: false,
            });
          }

          // Two eyeballs flying off the head
          for (let i = 0; i < 2; i++) {
            goreParticles.push({
              x: headPos.x + 0.5, y: headPos.y + 0.5,
              vx: (Math.random() - 0.5) * 12, vy: -6 - Math.random() * 6,
              rot: 0, rotSpeed: (Math.random() - 0.5) * 20,
              size: 4, color: "#fff", type: "eye", life: 1, stuck: false,
            });
          }

          // A few X_X dead face segments
          const faceCount = Math.min(3, Math.floor(snake.length / 3));
          for (let i = 0; i < faceCount; i++) {
            const seg = snake[Math.floor(Math.random() * snake.length)];
            goreParticles.push({
              x: seg.x + 0.5, y: seg.y + 0.5,
              vx: (Math.random() - 0.5) * 6, vy: -4 - Math.random() * 4,
              rot: (Math.random() - 0.5) * 0.5, rotSpeed: (Math.random() - 0.5) * 3,
              size: 6, color: "hsl(150, 80%, 40%)", type: "face", life: 1, stuck: false,
            });
          }

          // Green goop drips
          for (let i = 0; i < 10; i++) {
            const seg = snake[Math.floor(Math.random() * snake.length)];
            goreParticles.push({
              x: seg.x + 0.5, y: seg.y + 0.5,
              vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 3,
              rot: 0, rotSpeed: 0,
              size: 2 + Math.random() * 2,
              color: `hsl(140, 80%, ${30 + Math.random() * 20}%)`,
              type: "goop", life: 1, stuck: false,
            });
          }

          deathParticlesRef.current = {
            particles: goreParticles, splats: goreSplats, life: 1, flash: 1,
          };
          playGameOver();
          // Longer delay so carnage lingers
          setTimeout(() => setGameOver(true), 1400);
          // Continue rendering for death animation
          const deathLoop = (t: number) => {
            if (!running) return;
            const w = canvas.width;
            const h = canvas.height;
            drawGame(c, w, h);
            if (deathParticlesRef.current && deathParticlesRef.current.life > 0) {
              animFrameRef.current = requestAnimationFrame(deathLoop);
            }
          };
          animFrameRef.current = requestAnimationFrame(deathLoop);
          return;
        }

        const newSnake = [head, ...snake];
        movesSinceFoodRef.current++;
        tickCountRef.current++;

        if (slowModeRef.current > 0) slowModeRef.current--;

        // Danger pulse sound
        const fillPct = newSnake.length / (SIZE * SIZE);
        if (fillPct > 0.6) {
          dangerPulseTimerRef.current++;
          if (dangerPulseTimerRef.current % 15 === 0) playDangerPulse();
        }

        // Food check
        if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
          const ft = foodTypeRef.current;
          const basePoints = ft === "golden" ? 30 : 10;

          // Combo logic
          if (movesSinceFoodRef.current <= 10) {
            comboRef.current++;
          } else {
            comboRef.current = 1;
          }
          bestComboRef.current = Math.max(bestComboRef.current, comboRef.current);
          movesSinceFoodRef.current = 0;

          const comboMult = (comboRef.current >= 3 ? 2 : comboRef.current >= 2 ? 1.5 : 1) + (comboRef.current >= 2 ? getDragonBuffs().comboBonus : 0);
          const points = Math.round(basePoints * comboMult);
          scoreRef.current += points;
          setScore(scoreRef.current);

          // Sound
          playSnakeEat(newSnake.length);
          if (comboRef.current >= 2) playCombo(comboRef.current);
          if (ft === "golden" || ft === "slow") playPowerUp();

          // Particles
          const pColor = ft === "golden" ? CELL_COLORS.golden : ft === "slow" ? CELL_COLORS.slowFruit : CELL_COLORS.food;
          spawnEatParticles(head, pColor);

          // Slow mode
          if (ft === "slow") slowModeRef.current = 20; // ~20 ticks of slow

          // Next food
          eatCountRef.current++;
          const nextType = getFoodType(eatCountRef.current);
          foodTypeRef.current = nextType;
          foodRef.current = randomFood(newSnake);
          speedBonusRef.current += 2;
        } else {
          newSnake.pop();
          // Reset combo if too many moves
          if (movesSinceFoodRef.current > 15) comboRef.current = 0;
        }

        snakeRef.current = newSnake;
      }

      // --- RENDER ---
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = rect.width * dpr;
      const h = rect.height * dpr;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawGame(c, rect.width, rect.height);

      animFrameRef.current = requestAnimationFrame(loop);
    };

    animFrameRef.current = requestAnimationFrame(loop);
    return () => { running = false; cancelAnimationFrame(animFrameRef.current); };
  }, [started, gameOver, getSpeed, drawGame, spawnEatParticles]);

  // Keyboard controls
  useEffect(() => {
    if (!started || gameOver) return;
    const handler = (e: KeyboardEvent) => {
      const d = dirRef.current;
      let newDir: Pos | null = null;
      if ((e.key === "ArrowUp" || e.key === "w") && d.y !== 1) newDir = { x: 0, y: -1 };
      else if ((e.key === "ArrowDown" || e.key === "s") && d.y !== -1) newDir = { x: 0, y: 1 };
      else if ((e.key === "ArrowLeft" || e.key === "a") && d.x !== 1) newDir = { x: -1, y: 0 };
      else if ((e.key === "ArrowRight" || e.key === "d") && d.x !== -1) newDir = { x: 1, y: 0 };
      if (newDir) {
        e.preventDefault();
        playSnakeTurn();
        nextDirRef.current = newDir;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [started, gameOver]);

  // Touch swipe + on-screen button support
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    if (Math.max(absDx, absDy) < 20) return; // too short
    const d = dirRef.current;
    let newDir: Pos | null = null;
    if (absDx > absDy) {
      if (dx > 0 && d.x !== -1) newDir = { x: 1, y: 0 };
      else if (dx < 0 && d.x !== 1) newDir = { x: -1, y: 0 };
    } else {
      if (dy > 0 && d.y !== -1) newDir = { x: 0, y: 1 };
      else if (dy < 0 && d.y !== 1) newDir = { x: 0, y: -1 };
    }
    if (newDir) { playSnakeTurn(); nextDirRef.current = newDir; }
    touchStartRef.current = null;
  }, []);

  const changeDir = useCallback((d: Pos) => {
    const cur = dirRef.current;
    if (d.x !== -cur.x || d.y !== -cur.y) {
      playSnakeTurn();
      nextDirRef.current = d;
    }
  }, []);

  // Tesla steering wheel: scroll up = turn left, scroll down = turn right
  useTeslaInput({
    onUp: () => {
      const d = dirRef.current;
      // Rotate direction 90° counter-clockwise
      const newDir: Pos = { x: d.y, y: -d.x };
      changeDir(newDir);
    },
    onDown: () => {
      const d = dirRef.current;
      // Rotate direction 90° clockwise
      const newDir: Pos = { x: -d.y, y: d.x };
      changeDir(newDir);
    },
  }, started && !gameOver);

  // Game over save
  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      onGameOver(scoreRef.current, Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [gameOver, onGameOver]);

  const restart = useCallback(() => {
    savedRef.current = false;
    startRef.current = Date.now();
    snakeRef.current = [{ x: 7, y: 7 }];
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    foodRef.current = { x: 10, y: 7 }; // directly in path
    foodTypeRef.current = "normal";
    scoreRef.current = 0;
    eatCountRef.current = 0;
    comboRef.current = 0;
    movesSinceFoodRef.current = 0;
    bestComboRef.current = 0;
    speedBonusRef.current = 0;
    slowModeRef.current = 0;
    tickCountRef.current = 0;
    dangerPulseTimerRef.current = 0;
    particlesRef.current = [];
    deathParticlesRef.current = null;
    gameOverRef.current = false;
    setScore(0);
    setGameOver(false);
    setStarted(true);
  }, []);

  useSpaceStart(restart, !started);

  // Canvas resize observer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
    };
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [started]);

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🐍</p>
        <p className="font-display text-4xl text-foreground">PIXEL SNAKE</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-neon-green px-6 py-2 font-display text-sm text-background tracking-wider hover:opacity-90">
          SLITHER
        </button>
      </div>
    );
  }

  const snakeLen = snakeRef.current.length;
  const fillPct = Math.round((snakeLen / (SIZE * SIZE)) * 100);

  if (gameOver) return <GameOverScreen gameId="snake" score={score} statLine={`Length ${snakeLen} · ${fillPct}% filled`} onRestart={restart} skipSave />;

  return (
    <div className={`flex flex-col h-full w-full gap-2 relative ${shakeClass}`}>
      {/* HUD */}
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-neon-green">🐍 {snakeLen}</span>
        <div className="flex items-center gap-2">
          <DifficultyBadge difficulty={difficulty} />
          <span className="text-xs text-muted-foreground">{fillPct}%</span>
        </div>
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>

      {/* Canvas */}
      <div className="flex-1 min-h-0 flex items-center justify-center relative">
        <canvas
          ref={canvasRef}
          className="game-canvas rounded-lg w-full h-full"
          style={{ aspectRatio: "1/1", maxHeight: "70vh", maxWidth: "100%" }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        />
        <ScorePop score={score} />
        <ControlHint controls="← → ↑ ↓ MOVE · SWIPE ON MOBILE" teslaControls="🎡 SCROLL to steer · SWIPE ON SCREEN" duration={4000} />
      </div>

      {/* D-pad controls */}
      {!gameOver && <div className="grid grid-cols-3 gap-1 max-w-[220px] mx-auto flex-shrink-0">
        <div />
        <button onPointerDown={() => changeDir({ x: 0, y: -1 })}
          className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↑</button>
        <div />
        <button onPointerDown={() => changeDir({ x: -1, y: 0 })}
          className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">←</button>
        <button onPointerDown={() => changeDir({ x: 0, y: 1 })}
          className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">↓</button>
        <button onPointerDown={() => changeDir({ x: 1, y: 0 })}
          className="rounded bg-muted p-4 text-xl text-center font-bold active:scale-90 active:bg-primary/20 transition-transform">→</button>
      </div>}

      {gameOver && (
        <GameOverScreen
          gameId="snake"
          skipSave
          score={score}
          statLine={`Length: ${snakeLen} · ${fillPct}% filled · ×${bestComboRef.current} best combo`}
          onRestart={restart}
        />
      )}
    </div>
  );
}
