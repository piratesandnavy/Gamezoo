import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MoveUp } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { Button } from "@/components/ui/button";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import GameOverScreen from "@/components/games/GameOverScreen";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { playCapture, playGameOver, playHit, playJump, playLevelUp, playMove, playScore, playVictory, playWhoosh } from "@/lib/game-sounds";

const W = 640;
const H = 360;
const PLAYER_W = 18;
const PLAYER_H = 34;
const GRAVITY = 1280;
const RUN_SPEED = 190;
const JUMP_SPEED = 455;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER = 0.13;

type PlatformKind = "solid" | "phase" | "hazard";
type HazardKind = "spike" | "orb" | "laser";
type PickupKind = "clarity" | "surge";

interface Platform { x: number; y: number; w: number; h: number; kind: PlatformKind }
interface Hazard { x: number; y: number; w: number; h: number; kind: HazardKind; phase?: number }
interface Pickup { x: number; y: number; kind: PickupKind; taken: boolean }
interface Exit { x: number; y: number; w: number; h: number }
interface Level { name: string; subtitle: string; width: number; start: { x: number; y: number }; platforms: Platform[]; hazards: Hazard[]; pickups: Pickup[]; exit: Exit }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string }
interface Trail { x: number; y: number; life: number }
interface Palette { background: string; foreground: string; primary: string; secondary: string; accent: string; muted: string; destructive: string; green: string; yellow: string }
interface Hud { score: number; lives: number; level: number; clarity: number; combo: number; name: string }

const LEVELS: Level[] = [
  {
    name: "THE UNDERPASS", subtitle: "Concrete remembers every footstep", width: 1960, start: { x: 70, y: 270 },
    platforms: [
      { x: 0, y: 320, w: 360, h: 40, kind: "solid" }, { x: 420, y: 320, w: 300, h: 40, kind: "solid" },
      { x: 770, y: 286, w: 150, h: 18, kind: "phase" }, { x: 970, y: 320, w: 310, h: 40, kind: "solid" },
      { x: 1325, y: 270, w: 130, h: 18, kind: "solid" }, { x: 1500, y: 320, w: 460, h: 40, kind: "solid" },
      { x: 230, y: 242, w: 110, h: 14, kind: "solid" }, { x: 540, y: 224, w: 120, h: 14, kind: "solid" },
      { x: 1080, y: 230, w: 120, h: 14, kind: "phase" }, { x: 1600, y: 220, w: 120, h: 14, kind: "solid" },
    ],
    hazards: [
      { x: 520, y: 302, w: 48, h: 18, kind: "spike" }, { x: 1110, y: 294, w: 58, h: 26, kind: "spike" },
      { x: 1380, y: 226, w: 20, h: 20, kind: "orb", phase: 0 }, { x: 1730, y: 292, w: 16, h: 28, kind: "laser", phase: 1.2 },
    ],
    pickups: [
      { x: 282, y: 208, kind: "clarity", taken: false }, { x: 595, y: 190, kind: "clarity", taken: false },
      { x: 840, y: 245, kind: "surge", taken: false }, { x: 1138, y: 195, kind: "clarity", taken: false },
      { x: 1390, y: 225, kind: "surge", taken: false }, { x: 1658, y: 185, kind: "clarity", taken: false },
    ], exit: { x: 1880, y: 256, w: 38, h: 64 },
  },
  {
    name: "FALSE MEMORY", subtitle: "Trust rhythm, not appearance", width: 2240, start: { x: 60, y: 250 },
    platforms: [
      { x: 0, y: 320, w: 260, h: 40, kind: "solid" }, { x: 320, y: 285, w: 150, h: 16, kind: "phase" },
      { x: 525, y: 240, w: 120, h: 16, kind: "solid" }, { x: 700, y: 300, w: 170, h: 16, kind: "phase" },
      { x: 925, y: 320, w: 270, h: 40, kind: "solid" }, { x: 1245, y: 250, w: 120, h: 16, kind: "phase" },
      { x: 1420, y: 205, w: 135, h: 16, kind: "solid" }, { x: 1610, y: 270, w: 125, h: 16, kind: "phase" },
      { x: 1790, y: 320, w: 450, h: 40, kind: "solid" }, { x: 1900, y: 225, w: 100, h: 14, kind: "phase" },
      { x: 2040, y: 170, w: 100, h: 14, kind: "solid" },
    ],
    hazards: [
      { x: 1030, y: 294, w: 64, h: 26, kind: "spike" }, { x: 1490, y: 160, w: 22, h: 22, kind: "orb", phase: 2 },
      { x: 1835, y: 284, w: 16, h: 36, kind: "laser", phase: 0.4 }, { x: 1985, y: 278, w: 58, h: 42, kind: "spike" },
    ],
    pickups: [
      { x: 392, y: 250, kind: "clarity", taken: false }, { x: 580, y: 205, kind: "surge", taken: false },
      { x: 785, y: 265, kind: "clarity", taken: false }, { x: 1305, y: 215, kind: "clarity", taken: false },
      { x: 1484, y: 170, kind: "surge", taken: false }, { x: 1670, y: 235, kind: "clarity", taken: false },
      { x: 1950, y: 190, kind: "clarity", taken: false }, { x: 2090, y: 135, kind: "surge", taken: false },
    ], exit: { x: 2170, y: 256, w: 38, h: 64 },
  },
  {
    name: "THE DISSOLUTION", subtitle: "Move before the world decides", width: 2600, start: { x: 55, y: 260 },
    platforms: [
      { x: 0, y: 320, w: 230, h: 40, kind: "solid" }, { x: 290, y: 270, w: 110, h: 16, kind: "phase" },
      { x: 455, y: 220, w: 105, h: 16, kind: "phase" }, { x: 620, y: 290, w: 190, h: 16, kind: "solid" },
      { x: 865, y: 240, w: 110, h: 16, kind: "phase" }, { x: 1030, y: 190, w: 120, h: 16, kind: "solid" },
      { x: 1205, y: 270, w: 145, h: 16, kind: "phase" }, { x: 1405, y: 320, w: 260, h: 40, kind: "solid" },
      { x: 1720, y: 255, w: 115, h: 16, kind: "phase" }, { x: 1890, y: 205, w: 105, h: 16, kind: "phase" },
      { x: 2050, y: 275, w: 125, h: 16, kind: "solid" }, { x: 2230, y: 225, w: 110, h: 16, kind: "phase" },
      { x: 2390, y: 320, w: 210, h: 40, kind: "solid" },
    ],
    hazards: [
      { x: 690, y: 264, w: 55, h: 26, kind: "spike" }, { x: 1095, y: 145, w: 22, h: 22, kind: "orb", phase: 0 },
      { x: 1470, y: 282, w: 18, h: 38, kind: "laser", phase: 2.3 }, { x: 2082, y: 249, w: 52, h: 26, kind: "spike" },
      { x: 2450, y: 282, w: 18, h: 38, kind: "laser", phase: 0.8 },
    ],
    pickups: [
      { x: 345, y: 235, kind: "clarity", taken: false }, { x: 508, y: 185, kind: "surge", taken: false },
      { x: 920, y: 205, kind: "clarity", taken: false }, { x: 1090, y: 155, kind: "clarity", taken: false },
      { x: 1275, y: 235, kind: "surge", taken: false }, { x: 1780, y: 220, kind: "clarity", taken: false },
      { x: 1940, y: 170, kind: "surge", taken: false }, { x: 2285, y: 190, kind: "clarity", taken: false },
    ], exit: { x: 2520, y: 256, w: 38, h: 64 },
  },
];

const DIFF_SPEED: Record<DifficultyLevel, number> = { chill: 0.9, normal: 1, hard: 1.08, insane: 1.16 };
const DIFF_LIVES: Record<DifficultyLevel, number> = { chill: 5, normal: 4, hard: 3, insane: 2 };
const DIFF_SCORE: Record<DifficultyLevel, number> = { chill: 1, normal: 1.35, hard: 1.8, insane: 2.5 };

function cssColor(name: string, fallback: string) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return raw ? `hsl(${raw})` : fallback;
}
function readPalette(): Palette {
  return {
    background: cssColor("--background", "#07080d"), foreground: cssColor("--foreground", "#f4f4f5"),
    primary: cssColor("--primary", "#25d8e8"), secondary: cssColor("--secondary", "#e43d9f"),
    accent: cssColor("--accent", "#8a5cf6"), muted: cssColor("--muted-foreground", "#7c8394"),
    destructive: cssColor("--destructive", "#ff385c"), green: cssColor("--neon-green", "#25df9b"),
    yellow: cssColor("--neon-yellow", "#f7d74c"),
  };
}
function alpha(color: string, opacity: number) {
  return color.startsWith("hsl(") ? color.replace(")", ` / ${opacity})`) : color;
}
function overlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
function cloneLevel(index: number): Level {
  const source = LEVELS[index % LEVELS.length];
  return { ...source, platforms: source.platforms.map(p => ({ ...p })), hazards: source.hazards.map(h => ({ ...h })), pickups: source.pickups.map(p => ({ ...p })) };
}

export default function SuperMarioGame({ gameId, onGameOver }: GameComponentProps) {
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const [hud, setHud] = useState<Hud>({ score: 0, lives: 4, level: 1, clarity: 62, combo: 0, name: LEVELS[0].name });
  const [final, setFinal] = useState({ score: 0, level: 1, fragments: 0, win: false });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const touchRef = useRef<HTMLDivElement>(null);
  const keysRef = useRef(new Set<string>());
  const jumpRequestRef = useRef(false);
  const scaleRef = useRef(1);
  const [boardScale, setBoardScale] = useState(1);
  const savedRef = useRef(false);
  const startRef = useRef(Date.now());
  const difficulty = useDifficulty(hud.score, baseDifficulty);

  const stateRef = useRef({
    pal: null as Palette | null, level: cloneLevel(0), levelIndex: 0, x: 70, y: 270, vx: 0, vy: 0,
    grounded: false, facing: 1, camera: 0, lives: 4, score: 0, clarity: 62, fragments: 0, combo: 0,
    coyote: 0, jumpBuffer: 0, jumpHeld: false, invuln: 0, surge: 0, transition: 2.2, death: 0,
    particles: [] as Particle[], trail: [] as Trail[], elapsed: 0, over: false, won: false,
  });

  const resize = useCallback(() => {
    const el = boardRef.current;
    if (!el) return;
    const next = Math.min(el.clientWidth / W, el.clientHeight / H, 2.25);
    if (next > 0) { scaleRef.current = next; setBoardScale(next); }
  }, []);
  useEffect(() => {
    resize();
    const el = boardRef.current;
    const ro = el ? new ResizeObserver(resize) : null;
    if (el && ro) ro.observe(el);
    window.addEventListener("resize", resize);
    return () => { ro?.disconnect(); window.removeEventListener("resize", resize); };
  }, [resize, started, gameOver]);

  const restart = useCallback(() => {
    const level = cloneLevel(0);
    stateRef.current = {
      pal: readPalette(), level, levelIndex: 0, x: level.start.x, y: level.start.y, vx: 0, vy: 0,
      grounded: false, facing: 1, camera: 0, lives: DIFF_LIVES[baseDifficulty], score: 0, clarity: 62,
      fragments: 0, combo: 0, coyote: 0, jumpBuffer: 0, jumpHeld: false, invuln: 0, surge: 0,
      transition: 2.2, death: 0, particles: [], trail: [], elapsed: 0, over: false, won: false,
    };
    startRef.current = Date.now(); savedRef.current = false; setGameOver(false); setStarted(true);
    setHud({ score: 0, lives: DIFF_LIVES[baseDifficulty], level: 1, clarity: 62, combo: 0, name: level.name });
  }, [baseDifficulty]);
  useSpaceStart(restart, !started || gameOver);
  useTeslaInput({
    onLeft: () => keysRef.current.add("ArrowLeft"), onRight: () => keysRef.current.add("ArrowRight"),
    onUp: () => { jumpRequestRef.current = true; }, onConfirm: () => { jumpRequestRef.current = true; },
  }, started && !gameOver);

  useEffect(() => {
    if (!started || gameOver) return;
    const down = (event: KeyboardEvent) => {
      keysRef.current.add(event.key.toLowerCase());
      if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(event.key)) event.preventDefault();
      if (event.key === "ArrowUp" || event.key.toLowerCase() === "w" || event.code === "Space") jumpRequestRef.current = true;
    };
    const up = (event: KeyboardEvent) => keysRef.current.delete(event.key.toLowerCase());
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); keysRef.current.clear(); };
  }, [started, gameOver]);

  useEffect(() => {
    if (!started || gameOver) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * Math.max(1, scaleRef.current);
    canvas.width = W * dpr; canvas.height = H * dpr; context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = stateRef.current;
    const pal = s.pal ?? readPalette(); s.pal = pal;
    let raf = 0; let previous = performance.now(); let hudClock = 0;

    const burst = (x: number, y: number, color: string, count: number, force = 100) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2; const speed = force * (0.35 + Math.random() * 0.65);
        s.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0.35 + Math.random() * 0.4, max: 0.75, size: 1 + Math.random() * 3, color });
      }
    };
    const loadLevel = (index: number) => {
      s.levelIndex = index; s.level = cloneLevel(index); s.x = s.level.start.x; s.y = s.level.start.y; s.vx = 0; s.vy = 0;
      s.camera = 0; s.clarity = Math.max(38, 62 - index * 8); s.combo = 0; s.transition = 2.4; s.invuln = 1;
      playLevelUp();
    };
    const end = (win: boolean) => {
      if (s.over) return;
      s.over = true; s.won = win; if (win) { s.score += 1500; playVictory(); } else playGameOver();
      setFinal({ score: s.score, level: s.levelIndex + 1, fragments: s.fragments, win }); setGameOver(true);
    };
    const damage = () => {
      if (s.invuln > 0 || s.death > 0) return;
      s.lives--; s.combo = 0; s.clarity = Math.min(100, s.clarity + 18); s.death = 0.55; s.invuln = 1.6;
      burst(s.x + PLAYER_W / 2, s.y + PLAYER_H / 2, pal.destructive, 24, 170); playHit();
      if (s.lives <= 0) { end(false); return; }
    };

    const update = (dt: number) => {
      if (s.over) return;
      s.elapsed += dt; s.transition = Math.max(0, s.transition - dt); s.invuln = Math.max(0, s.invuln - dt); s.surge = Math.max(0, s.surge - dt);
      const phaseVisible = Math.sin(s.elapsed * (2.4 + s.levelIndex * 0.3)) > -0.32;
      if (s.death > 0) {
        s.death -= dt;
        if (s.death <= 0 && !s.over) { s.x = s.level.start.x; s.y = s.level.start.y; s.vx = 0; s.vy = 0; s.camera = Math.max(0, s.x - 170); }
      } else {
        const keys = keysRef.current;
        const left = keys.has("arrowleft") || keys.has("a"); const right = keys.has("arrowright") || keys.has("d");
        const move = (right ? 1 : 0) - (left ? 1 : 0);
        const maxSpeed = RUN_SPEED * DIFF_SPEED[baseDifficulty] * (s.surge > 0 ? 1.22 : 1);
        const accel = s.grounded ? 1300 : 740;
        if (move) { s.vx += move * accel * dt; s.facing = move; }
        else s.vx *= Math.pow(s.grounded ? 0.0009 : 0.1, dt);
        s.vx = Math.max(-maxSpeed, Math.min(maxSpeed, s.vx));
        if (jumpRequestRef.current) { s.jumpBuffer = JUMP_BUFFER; jumpRequestRef.current = false; }
        else s.jumpBuffer = Math.max(0, s.jumpBuffer - dt);
        s.coyote = s.grounded ? COYOTE_TIME : Math.max(0, s.coyote - dt);
        const held = keys.has("arrowup") || keys.has("w") || keys.has(" ");
        if (s.jumpBuffer > 0 && s.coyote > 0) {
          s.vy = -JUMP_SPEED; s.grounded = false; s.coyote = 0; s.jumpBuffer = 0; s.jumpHeld = true;
          burst(s.x + PLAYER_W / 2, s.y + PLAYER_H, pal.primary, 8, 75); playJump();
        }
        if (!held && s.jumpHeld && s.vy < -120) { s.vy *= 0.52; s.jumpHeld = false; }
        s.vy = Math.min(720, s.vy + GRAVITY * dt);
        const oldX = s.x; const oldY = s.y;
        s.x += s.vx * dt;
        const activePlatforms = s.level.platforms.filter(p => p.kind !== "phase" || phaseVisible);
        for (const p of activePlatforms) {
          if (!overlap(s.x, oldY, PLAYER_W, PLAYER_H, p.x, p.y, p.w, p.h)) continue;
          if (oldX + PLAYER_W <= p.x + 4 && s.vx > 0) { s.x = p.x - PLAYER_W; s.vx = 0; }
          else if (oldX >= p.x + p.w - 4 && s.vx < 0) { s.x = p.x + p.w; s.vx = 0; }
        }
        s.y += s.vy * dt; s.grounded = false;
        for (const p of activePlatforms) {
          if (!overlap(s.x, s.y, PLAYER_W, PLAYER_H, p.x, p.y, p.w, p.h)) continue;
          if (oldY + PLAYER_H <= p.y + 8 && s.vy >= 0) { s.y = p.y - PLAYER_H; s.vy = 0; s.grounded = true; }
          else if (oldY >= p.y + p.h - 5 && s.vy < 0) { s.y = p.y + p.h; s.vy = 30; }
        }
        s.x = Math.max(0, Math.min(s.level.width - PLAYER_W, s.x));
        if (s.y > H + 80) damage();
        for (const h of s.level.hazards) {
          let hx = h.x; let hy = h.y; let active = true;
          if (h.kind === "orb") { hy += Math.sin(s.elapsed * 2.5 + (h.phase ?? 0)) * 45; hx += Math.cos(s.elapsed * 1.6 + (h.phase ?? 0)) * 20; }
          if (h.kind === "laser") active = Math.sin(s.elapsed * 2.8 + (h.phase ?? 0)) > -0.25;
          if (active && overlap(s.x, s.y, PLAYER_W, PLAYER_H, hx, hy, h.w, h.h)) damage();
        }
        for (const pickup of s.level.pickups) {
          if (pickup.taken || !overlap(s.x, s.y, PLAYER_W, PLAYER_H, pickup.x - 9, pickup.y - 9, 18, 18)) continue;
          pickup.taken = true; s.fragments++; s.combo++; s.score += Math.round((100 + s.combo * 25) * DIFF_SCORE[baseDifficulty]);
          if (pickup.kind === "clarity") { s.clarity = Math.max(0, s.clarity - 14); playCapture(); }
          else { s.surge = 4.5; playWhoosh(); }
          burst(pickup.x, pickup.y, pickup.kind === "clarity" ? pal.primary : pal.yellow, 18, 130); playScore(false);
        }
        const exit = s.level.exit;
        if (overlap(s.x, s.y, PLAYER_W, PLAYER_H, exit.x, exit.y, exit.w, exit.h)) {
          s.score += Math.round((650 + s.lives * 100) * DIFF_SCORE[baseDifficulty]); playMove();
          if (s.levelIndex >= LEVELS.length - 1) end(true); else loadLevel(s.levelIndex + 1);
        }
        if (Math.abs(s.vx) > 40) {
          s.trail.push({ x: s.x + PLAYER_W / 2, y: s.y + PLAYER_H / 2, life: 0.32 });
          if (s.trail.length > 18) s.trail.shift();
        }
        s.camera += (Math.max(0, Math.min(s.level.width - W, s.x - W * 0.34)) - s.camera) * Math.min(1, dt * 6);
      }
      for (const p of s.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 180 * dt; p.life -= dt; }
      s.particles = s.particles.filter(p => p.life > 0); for (const t of s.trail) t.life -= dt; s.trail = s.trail.filter(t => t.life > 0);
      s.clarity = Math.min(100, s.clarity + dt * (1.4 + s.levelIndex * 0.5));
    };

    const draw = () => {
      const trip = s.clarity / 100; const time = s.elapsed; const cx = s.camera;
      const bg = context.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, pal.background); bg.addColorStop(0.58, alpha(pal.accent, 0.16 + trip * 0.1)); bg.addColorStop(1, alpha(pal.secondary, 0.15));
      context.fillStyle = bg; context.fillRect(0, 0, W, H);
      context.save();
      const warp = trip > 0.58 ? Math.sin(time * 1.7) * (trip - 0.58) * 6 : 0; context.translate(warp, 0);
      // Architectural parallax: sober, serious, and deliberately sparse.
      for (let layer = 0; layer < 3; layer++) {
        const speed = 0.08 + layer * 0.08; const spacing = 150 - layer * 20; const baseY = 235 - layer * 36;
        context.strokeStyle = alpha(layer === 2 ? pal.primary : pal.muted, 0.08 + layer * 0.035); context.lineWidth = 1;
        for (let x = -((cx * speed) % spacing) - spacing; x < W + spacing; x += spacing) {
          const height = 45 + ((Math.floor((x + cx * speed) / spacing) * 37) % 80 + 80) % 80;
          context.strokeRect(x, baseY - height, spacing * 0.62, height); context.beginPath(); context.moveTo(x, baseY); context.lineTo(x + spacing * 0.62, baseY - height); context.stroke();
        }
      }
      context.globalCompositeOperation = "lighter";
      for (let i = 0; i < 9; i++) {
        const y = 45 + i * 31 + Math.sin(time * 0.8 + i) * trip * 8;
        context.strokeStyle = alpha(i % 2 ? pal.secondary : pal.primary, 0.035 + trip * 0.025); context.beginPath();
        context.moveTo(0, y); context.bezierCurveTo(W * 0.3, y + Math.sin(time + i) * 18, W * 0.7, y - Math.cos(time * 0.7 + i) * 18, W, y); context.stroke();
      }
      context.globalCompositeOperation = "source-over";
      const phaseVisible = Math.sin(time * (2.4 + s.levelIndex * 0.3)) > -0.32;
      for (const p of s.level.platforms) {
        const px = p.x - cx; if (px + p.w < -10 || px > W + 10) continue;
        const visible = p.kind !== "phase" || phaseVisible; const opacity = p.kind === "phase" ? (visible ? 0.78 : 0.13) : 1;
        context.fillStyle = alpha(p.kind === "phase" ? pal.accent : pal.foreground, 0.12 * opacity); context.fillRect(px, p.y, p.w, p.h);
        context.fillStyle = alpha(p.kind === "phase" ? pal.secondary : pal.primary, 0.85 * opacity); context.fillRect(px, p.y, p.w, 2);
        context.strokeStyle = alpha(pal.foreground, 0.09 * opacity);
        for (let gx = px + 12; gx < px + p.w; gx += 24) { context.beginPath(); context.moveTo(gx, p.y + 4); context.lineTo(gx - 8, p.y + p.h); context.stroke(); }
      }
      for (const h of s.level.hazards) {
        let hx = h.x - cx; let hy = h.y; let active = true;
        if (h.kind === "orb") { hy += Math.sin(time * 2.5 + (h.phase ?? 0)) * 45; hx += Math.cos(time * 1.6 + (h.phase ?? 0)) * 20; }
        if (h.kind === "laser") active = Math.sin(time * 2.8 + (h.phase ?? 0)) > -0.25;
        context.save(); context.shadowColor = pal.destructive; context.shadowBlur = active ? 12 : 0; context.strokeStyle = alpha(pal.destructive, active ? 0.95 : 0.18); context.fillStyle = alpha(pal.destructive, active ? 0.7 : 0.12);
        if (h.kind === "spike") { const n = Math.max(2, Math.floor(h.w / 13)); context.beginPath(); context.moveTo(hx, hy + h.h); for (let i = 0; i < n; i++) { context.lineTo(hx + (i + 0.5) * h.w / n, hy); context.lineTo(hx + (i + 1) * h.w / n, hy + h.h); } context.fill(); }
        else if (h.kind === "orb") { context.beginPath(); context.arc(hx + h.w / 2, hy + h.h / 2, h.w / 2, 0, Math.PI * 2); context.stroke(); context.beginPath(); context.arc(hx + h.w / 2, hy + h.h / 2, 3, 0, Math.PI * 2); context.fill(); }
        else { context.fillRect(hx, hy, h.w, h.h); context.fillStyle = pal.foreground; context.fillRect(hx + 5, hy, 6, h.h); }
        context.restore();
      }
      for (const pickup of s.level.pickups) {
        if (pickup.taken) continue; const px = pickup.x - cx; const pulse = 1 + Math.sin(time * 4 + pickup.x) * 0.15;
        context.save(); context.translate(px, pickup.y); context.rotate(time * 0.8); context.scale(pulse, pulse); context.strokeStyle = pickup.kind === "clarity" ? pal.primary : pal.yellow; context.shadowColor = context.strokeStyle; context.shadowBlur = 12; context.lineWidth = 2;
        context.beginPath(); context.moveTo(0, -8); context.lineTo(7, 0); context.lineTo(0, 8); context.lineTo(-7, 0); context.closePath(); context.stroke(); context.restore();
      }
      const exit = s.level.exit; const ex = exit.x - cx;
      context.save(); context.strokeStyle = pal.yellow; context.shadowColor = pal.yellow; context.shadowBlur = 18; context.lineWidth = 2; context.strokeRect(ex, exit.y, exit.w, exit.h);
      for (let i = 0; i < 5; i++) { context.fillStyle = alpha(i % 2 ? pal.yellow : pal.foreground, 0.25); context.fillRect(ex + 5 + i * 6, exit.y + 5, 2, exit.h - 10); } context.restore();
      for (const t of s.trail) { context.fillStyle = alpha(s.surge > 0 ? pal.yellow : pal.primary, Math.max(0, t.life)); context.fillRect(t.x - cx - 2, t.y - 2, 4, 4); }
      if (s.death <= 0 && (s.invuln <= 0 || Math.floor(s.invuln * 12) % 2 === 0)) {
        const px = s.x - cx; const py = s.y; context.save(); context.translate(px + PLAYER_W / 2, py + PLAYER_H / 2); context.scale(s.facing, 1);
        const lean = Math.max(-0.15, Math.min(0.15, s.vx / 900)); context.rotate(lean); context.shadowColor = s.surge > 0 ? pal.yellow : pal.primary; context.shadowBlur = 13;
        context.fillStyle = pal.foreground; context.fillRect(-5, -16, 10, 10); context.fillStyle = s.surge > 0 ? pal.yellow : pal.primary; context.fillRect(-7, -5, 14, 16);
        context.fillStyle = pal.background; context.fillRect(1, -13, 2, 2); context.strokeStyle = pal.foreground; context.lineWidth = 3; context.beginPath(); context.moveTo(-4, 11); context.lineTo(-6 - Math.sin(time * 12) * 3, 17); context.moveTo(4, 11); context.lineTo(6 + Math.sin(time * 12) * 3, 17); context.stroke(); context.restore();
      }
      for (const p of s.particles) { context.fillStyle = alpha(p.color, Math.max(0, p.life / p.max)); context.fillRect(p.x - cx, p.y, p.size, p.size); }
      context.restore();
      if (trip > 0.42) {
        context.save(); context.globalCompositeOperation = "screen"; context.globalAlpha = Math.min(0.14, (trip - 0.42) * 0.22);
        context.fillStyle = pal.secondary; context.fillRect(Math.sin(time * 1.3) * 5, 0, W / 3, H); context.fillStyle = pal.primary; context.fillRect(W * 0.66 + Math.cos(time) * 5, 0, W / 3, H); context.restore();
      }
      if (s.transition > 0) {
        const a = Math.min(1, s.transition * 1.5); context.fillStyle = alpha(pal.background, 0.68 * a); context.fillRect(0, H / 2 - 42, W, 82);
        context.textAlign = "center"; context.fillStyle = alpha(pal.foreground, a); context.font = "700 18px monospace"; context.fillText(`0${s.levelIndex + 1}  ${s.level.name}`, W / 2, H / 2 - 5);
        context.fillStyle = alpha(pal.muted, a); context.font = "10px monospace"; context.fillText(s.level.subtitle.toUpperCase(), W / 2, H / 2 + 18);
      }
      context.fillStyle = alpha(pal.foreground, 0.03); for (let y = 0; y < H; y += 4) context.fillRect(0, y, W, 1);
    };

    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - previous) / 1000); previous = now; update(dt); draw(); hudClock += dt;
      if (hudClock > 0.08) { hudClock = 0; setHud({ score: s.score, lives: s.lives, level: s.levelIndex + 1, clarity: Math.round(s.clarity), combo: s.combo, name: s.level.name }); }
      if (!s.over) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame); return () => cancelAnimationFrame(raf);
  }, [started, gameOver, baseDifficulty]);

  useEffect(() => {
    if (!gameOver || savedRef.current) return;
    savedRef.current = true; onGameOver(final.score, Math.round((Date.now() - startRef.current) / 1000), final.win);
  }, [gameOver, final.score, final.win, onGameOver]);

  const hold = (key: string, active: boolean) => {
    if (active) keysRef.current.add(key); else keysRef.current.delete(key);
  };

  if (!started) {
    return (
      <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center gap-5 px-4 py-6 text-center">
        <div className="relative h-24 w-24 overflow-hidden rounded-full border border-primary/40 bg-muted/30 shadow-[inset_0_0_28px_hsl(var(--primary)/0.16)]">
          <div className="absolute inset-4 rotate-45 border border-secondary/70" />
          <div className="absolute inset-8 rotate-45 border border-primary" />
          <div className="absolute left-1/2 top-0 h-full w-px bg-primary/50" />
        </div>
        <div className="space-y-2">
          <p className="font-display text-3xl tracking-widest text-foreground">PSYCHEDELIC ESCAPE</p>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-muted-foreground">A precision run through unstable architecture. Read the rhythm, collect clarity fragments, and reach the exit before perception collapses.</p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-[10px] font-display tracking-widest text-muted-foreground">
          <span className="border-t border-primary/40 px-2 pt-2">3 ACTS</span><span className="border-t border-secondary/40 px-2 pt-2">PHASE WALLS</span><span className="border-t border-neon-yellow/40 px-2 pt-2">MOMENTUM</span>
        </div>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <Button onClick={restart} variant="secondary" className="min-w-40 font-display tracking-widest">ENTER</Button>
        <p className="text-[10px] tracking-wider text-muted-foreground/70">A / D OR ARROWS · SPACE TO JUMP · HOLD FOR HEIGHT</p>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col gap-2 touch-none">
      <div className="flex flex-shrink-0 items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2 neon-border">
        <span className="min-w-14 font-display text-xs tracking-widest text-foreground">{hud.name}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-xs text-neon-yellow">{hud.score}</span>
      </div>
      {!gameOver && (
        <div className="flex flex-shrink-0 items-center gap-2 px-1 text-[9px] font-display tracking-widest text-muted-foreground">
          <span>ACT {hud.level}/3</span><div className="h-1 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${hud.clarity}%` }} /></div>
          <span>DRIFT {hud.clarity}%</span><span className="text-destructive">{"◆".repeat(Math.max(0, hud.lives))}</span>{hud.combo > 1 && <span className="text-neon-yellow">{hud.combo}×</span>}
        </div>
      )}
      {!gameOver && (
        <div ref={boardRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-xl border border-primary/30 bg-background shadow-[inset_0_0_28px_hsl(var(--primary)/0.08)]">
          <div ref={touchRef} className="relative overflow-hidden" style={{ width: W, height: H, transform: `scale(${boardScale})`, transformOrigin: "center" }}>
            <canvas ref={canvasRef} className="block" style={{ width: W, height: H }} />
          </div>
        </div>
      )}
      {!gameOver && (
        <div className="flex flex-shrink-0 items-center justify-center gap-4 py-1">
          <Button variant="outline" size="icon" className="h-14 w-14 touch-none rounded-full border-primary/30 bg-muted/50" aria-label="Move left" onPointerDown={() => hold("arrowleft", true)} onPointerUp={() => hold("arrowleft", false)} onPointerCancel={() => hold("arrowleft", false)}><ChevronLeft /></Button>
          <Button variant="secondary" size="icon" className="h-16 w-16 touch-none rounded-full" aria-label="Jump" onPointerDown={() => { hold("arrowup", true); jumpRequestRef.current = true; }} onPointerUp={() => hold("arrowup", false)} onPointerCancel={() => hold("arrowup", false)}><MoveUp /></Button>
          <Button variant="outline" size="icon" className="h-14 w-14 touch-none rounded-full border-primary/30 bg-muted/50" aria-label="Move right" onPointerDown={() => hold("arrowright", true)} onPointerUp={() => hold("arrowright", false)} onPointerCancel={() => hold("arrowright", false)}><ChevronRight /></Button>
        </div>
      )}
      {gameOver && (
        <GameOverScreen gameId={gameId || "super-mario"} score={final.score} isWin={final.win} statLine={`Act ${final.level}/3 • ${final.fragments} fragments recovered`} onRestart={restart} skipSave />
      )}
    </div>
  );
}
