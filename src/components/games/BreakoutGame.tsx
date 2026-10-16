import { useActivePet, isDragonFormActive } from '@/lib/pet-sprite';
import { drawMiniDragon } from '@/lib/dragon-sprite';
import { useState, useEffect, useRef, useCallback } from "react";
import { ChevronLeft, ChevronRight, Zap } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { useSpaceStart } from "@/hooks/use-space-start";
import type { DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import GameOverScreen from "@/components/games/GameOverScreen";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import {
  playBounce, playBreak, playLoseLife, playVictory, playGameOver,
  playPowerUp, playCombo, playShoot, playHit, playLevelUp, playBumper,
} from "@/lib/game-sounds";

/* ───────────── Constants ───────────── */
const W = 300, H = 420;
const COLS = 10;
const BRICK_W = W / COLS, BRICK_H = 14, TOP = 46;
const BALL_R = 4.5;
const PADDLE_Y = H - 22, PADDLE_H = 7;
const BASE_PADDLE_W = 56;
const BASE_SPEED: Record<DifficultyLevel, number> = { chill: 250, normal: 295, hard: 340, insane: 390 };
const DIFF_BONUS: Record<DifficultyLevel, number> = { chill: 1, normal: 1.4, hard: 2, insane: 2.8 };
const MIN_VY_RATIO = 0.38;

/* Stage maps. 1-5 color bricks (1 hit), R=2 hits, T=3 hits, X=explosive, S=steel (unbreakable) */
const STAGES: { name: string; map: string[] }[] = [
  { name: "NEON GRID", map: [
    "1111111111", "2222222222", "3333333333", "4444444444", "5555555555",
  ] },
  { name: "CYBER PYRAMID", map: [
    "....TT....", "...R11R...", "..222X222.", ".33333333.", "4444XX4444", "5555555555",
  ] },
  { name: "INVADER", map: [
    "..1....1..", "...2..2...", "..RRRRRR..", ".33X33X33.", "4444444444", "4.4....4.4", "...55.55...".slice(0, 10),
  ] },
  { name: "FORTIFIED VAULT", map: [
    "S........S", "STTTTTTTTS", "S1X1111X1S", "S22222222S", "S3333RR33S", "SS..44..SS",
  ] },
  { name: "DIAMOND CITADEL", map: [
    "....RR....", "...1XX1...", "..222222..", ".3333T3333".slice(0, 10), "..444444..", "...5XX5...", "....RR....", "S........S",
  ] },
  { name: "BOSS BARRICADE", map: [
    "TTTTTTTTTT", "RXRRXXRRXR", "1111111111", "S2S2S2S2S2", "3333333333", "4X44XX44X4", "RRRRRRRRRR",
  ] },
];

type BrickKind = "n" | "R" | "T" | "X" | "S";
interface Brick { x: number; y: number; w: number; h: number; hp: number; max: number; kind: BrickKind; color: string; flash: number; alive: boolean; }
interface Ball { x: number; y: number; vx: number; vy: number; stuck: boolean; trail: { x: number; y: number }[]; }
type PUKind = "multi" | "laser" | "wide" | "fire" | "shield" | "slow";
interface PowerUp { x: number; y: number; kind: PUKind; }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; }
interface FloatText { x: number; y: number; text: string; life: number; color: string; }
interface Laser { x: number; y: number; }

const PU_META: Record<PUKind, { label: string; color: string; icon: string }> = {
  multi: { label: "MULTI-BALL", color: "neonYellow", icon: "M" },
  laser: { label: "LASERS", color: "secondary", icon: "L" },
  wide: { label: "WIDE PADDLE", color: "neonGreen", icon: "W" },
  fire: { label: "FIREBALL", color: "destructive", icon: "F" },
  shield: { label: "SHIELD", color: "primary", icon: "S" },
  slow: { label: "SLOW-MO", color: "accent", icon: "T" },
};
const PU_KINDS = Object.keys(PU_META) as PUKind[];

type Palette = Record<"primary" | "secondary" | "accent" | "neonGreen" | "neonYellow" | "destructive" | "foreground" | "muted" | "steel", string>;

function readPalette(): Palette {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string, fb: string) => { const r = cs.getPropertyValue(n).trim(); return r ? `hsl(${r})` : fb; };
  return {
    primary: v("--primary", "#00e5ff"), secondary: v("--secondary", "#ff33cc"), accent: v("--accent", "#a24dff"),
    neonGreen: v("--neon-green", "#00e676"), neonYellow: v("--neon-yellow", "#ffd400"),
    destructive: v("--destructive", "#ff3355"), foreground: v("--foreground", "#f5f7fa"),
    muted: v("--muted-foreground", "#7a8599"), steel: v("--muted-foreground", "#8899aa"),
  };
}

function withAlpha(hsl: string, a: number) {
  return hsl.startsWith("hsl(") ? hsl.replace(")", ` / ${a})`) : hsl;
}

function buildStage(idx: number, pal: Palette): Brick[] {
  const rowColors = [pal.secondary, pal.accent, pal.primary, pal.neonGreen, pal.neonYellow];
  const def = STAGES[idx % STAGES.length];
  const bricks: Brick[] = [];
  def.map.forEach((row, r) => {
    for (let c = 0; c < COLS; c++) {
      const ch = row[c] ?? ".";
      if (ch === ".") continue;
      const base = { x: c * BRICK_W + 1, y: TOP + r * BRICK_H + 1, w: BRICK_W - 2, h: BRICK_H - 2, flash: 0, alive: true };
      if (ch >= "1" && ch <= "5") bricks.push({ ...base, hp: 1, max: 1, kind: "n", color: rowColors[+ch - 1] });
      else if (ch === "R") bricks.push({ ...base, hp: 2, max: 2, kind: "R", color: pal.accent });
      else if (ch === "T") bricks.push({ ...base, hp: 3, max: 3, kind: "T", color: pal.secondary });
      else if (ch === "X") bricks.push({ ...base, hp: 1, max: 1, kind: "X", color: pal.destructive });
      else if (ch === "S") bricks.push({ ...base, hp: 999, max: 999, kind: "S", color: pal.steel });
    }
  });
  return bricks;
}

interface HudState { score: number; lives: number; stage: number; combo: number; effects: { kind: PUKind; left: number }[]; banner: string | null; }

export default function BreakoutGame({ gameId, onGameOver, hatchDifficulty }: GameComponentProps) {
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>(hatchDifficulty ?? "normal");
  const [gameOver, setGameOver] = useState(false);
  const [final, setFinal] = useState({ score: 0, stage: 1, bricks: 0, bestCombo: 0, win: false });
  const [hud, setHud] = useState<HudState>({ score: 0, lives: 3, stage: 1, combo: 0, effects: [], banner: null });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const boardContainerRef = useRef<HTMLDivElement>(null);
  const [boardScale, setBoardScale] = useState(1);
  const startTimeRef = useRef(Date.now());
  const savedRef = useRef(false);
  const activePet = useActivePet();
  const dragonRef = useRef(false);
  dragonRef.current = isDragonFormActive(activePet);
  const lastPxRef = useRef(0);
  const keysRef = useRef<Set<string>>(new Set());
  const pointerXRef = useRef<number | null>(null);
  const fireRequestRef = useRef(false);

  const g = useRef({
    pal: null as Palette | null,
    diff: "normal" as DifficultyLevel,
    px: W / 2, pw: BASE_PADDLE_W, stage: 0,
    balls: [] as Ball[], bricks: [] as Brick[], pus: [] as PowerUp[], parts: [] as Particle[], texts: [] as FloatText[], lasers: [] as Laser[],
    score: 0, lives: 3, combo: 0, bestCombo: 0, bricksBroken: 0, rally: 0,
    timers: { laser: 0, wide: 0, fire: 0, slow: 0 } as Record<"laser" | "wide" | "fire" | "slow", number>,
    shield: 0, laserCooldown: 0, stuckTimer: 0, bannerT: 0, banner: null as string | null,
    paddleGlow: 0, flash: 0, over: false, transition: 0,
  });

  const updateScale = useCallback(() => {
    const el = boardContainerRef.current;
    if (!el) return;
    const cw = el.clientWidth, ch = el.clientHeight;
    if (cw > 0 && ch > 0) setBoardScale(Math.min(cw / W, ch / H, 2.6));
  }, []);
  useEffect(() => {
    updateScale();
    const el = boardContainerRef.current;
    const ro = el ? new ResizeObserver(updateScale) : null;
    if (el && ro) ro.observe(el);
    window.addEventListener("resize", updateScale);
    return () => { ro?.disconnect(); window.removeEventListener("resize", updateScale); };
  }, [updateScale, started, gameOver]);

  const speedFor = useCallback(() => {
    const s = g.current;
    const base = BASE_SPEED[s.diff] + Math.min(s.stage, 10) * 14;
    const rally = 1 + Math.min(s.rally, 12) * 0.018;
    return base * rally * (s.timers.slow > 0 ? 0.62 : 1);
  }, []);

  const newBall = useCallback((stuck = true): Ball => {
    const s = g.current;
    return { x: s.px, y: PADDLE_Y - BALL_R - 1, vx: 0, vy: 0, stuck, trail: [] };
  }, []);

  const launch = useCallback((b: Ball) => {
    const sp = speedFor();
    const ang = (-Math.PI / 2) + (Math.random() - 0.5) * 0.7;
    b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp; b.stuck = false;
  }, [speedFor]);

  const showBanner = (text: string, t = 1.6) => { const s = g.current; s.banner = text; s.bannerT = t; };

  const loadStage = useCallback((idx: number) => {
    const s = g.current;
    s.stage = idx; s.bricks = buildStage(idx, s.pal!);
    s.pus = []; s.lasers = []; s.rally = 0; s.combo = 0;
    s.balls = [newBall(true)]; s.stuckTimer = 2.2;
    const loop = Math.floor(idx / STAGES.length);
    showBanner(`STAGE ${idx + 1}${loop ? ` · LOOP ${loop + 1}` : ""} — ${STAGES[idx % STAGES.length].name}`, 2);
  }, [newBall]);

  const restart = useCallback(() => {
    const s = g.current;
    s.pal = readPalette(); s.diff = baseDifficulty;
    s.px = W / 2; s.pw = BASE_PADDLE_W; s.score = 0; s.lives = 3; s.bestCombo = 0; s.bricksBroken = 0;
    s.timers = { laser: 0, wide: 0, fire: 0, slow: 0 }; s.shield = 0; s.parts = []; s.texts = []; s.over = false; s.flash = 0; s.transition = 0;
    loadStage(0);
    savedRef.current = false; startTimeRef.current = Date.now();
    setGameOver(false); setStarted(true);
  }, [baseDifficulty, loadStage]);

  useSpaceStart(restart, !started);

  /* ── Input ── */
  useEffect(() => {
    if (!started || gameOver) return;
    const down = (e: KeyboardEvent) => {
      keysRef.current.add(e.key);
      if (e.code === "Space" || e.key === "ArrowUp") { e.preventDefault(); fireRequestRef.current = true; }
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    const el = containerRef.current;
    const toX = (clientX: number) => {
      const rect = el?.getBoundingClientRect();
      if (rect) pointerXRef.current = ((clientX - rect.left) / rect.width) * W;
    };
    const move = (e: PointerEvent) => toX(e.clientX);
    const pdown = (e: PointerEvent) => { toX(e.clientX); fireRequestRef.current = true; };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    el?.addEventListener("pointermove", move);
    el?.addEventListener("pointerdown", pdown);
    return () => {
      window.removeEventListener("keydown", down); window.removeEventListener("keyup", up);
      el?.removeEventListener("pointermove", move); el?.removeEventListener("pointerdown", pdown);
      keysRef.current.clear();
    };
  }, [started, gameOver]);

  useTeslaInput({
    onUp: () => { pointerXRef.current = null; g.current.px = Math.max(g.current.pw / 2, g.current.px - 16); },
    onDown: () => { pointerXRef.current = null; g.current.px = Math.min(W - g.current.pw / 2, g.current.px + 16); },
  }, started && !gameOver);

  /* ── Main loop ── */
  useEffect(() => {
    if (!started || gameOver) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * Math.max(1, boardScale);
    canvas.width = W * dpr; canvas.height = H * dpr;
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0, last = performance.now(), hudAcc = 0;
    const s = g.current;
    const pal = s.pal!;

    const burst = (x: number, y: number, color: string, n: number, power = 120) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = power * (0.3 + Math.random());
        s.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, life: 0.5 + Math.random() * 0.4, max: 0.9, color, size: 1 + Math.random() * 2.2 });
      }
    };
    const float = (x: number, y: number, text: string, color: string) => s.texts.push({ x, y, text, life: 1, color });

    const destroyBrick = (br: Brick, viaExplosion = false) => {
      if (!br.alive || br.kind === "S") return;
      br.alive = false; s.bricksBroken++;
      s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo);
      const tierPts = br.kind === "T" ? 40 : br.kind === "R" ? 25 : br.kind === "X" ? 30 : 10;
      const mult = 1 + Math.floor(s.combo / 4) * 0.5;
      const pts = Math.round(tierPts * mult * DIFF_BONUS[s.diff]);
      s.score += pts;
      burst(br.x + br.w / 2, br.y + br.h / 2, br.color, viaExplosion ? 8 : 14);
      if (s.combo > 0 && s.combo % 5 === 0) { float(br.x + br.w / 2, br.y, `${s.combo}x COMBO!`, pal.neonYellow); playCombo(s.combo); }
      else if (!viaExplosion) float(br.x + br.w / 2, br.y, `+${pts}`, br.color);
      if (Math.random() < (br.kind === "n" ? 0.12 : 0.22)) {
        s.pus.push({ x: br.x + br.w / 2, y: br.y + br.h / 2, kind: PU_KINDS[Math.floor(Math.random() * PU_KINDS.length)] });
      }
      if (br.kind === "X") {
        playHit(); s.flash = 0.25;
        burst(br.x + br.w / 2, br.y + br.h / 2, pal.neonYellow, 26, 200);
        float(br.x + br.w / 2, br.y - 4, "BOOM!", pal.destructive);
        const cx = br.x + br.w / 2, cy = br.y + br.h / 2;
        s.bricks.forEach(o => {
          if (o.alive && Math.abs(o.x + o.w / 2 - cx) < BRICK_W * 1.6 && Math.abs(o.y + o.h / 2 - cy) < BRICK_H * 1.6) {
            if (o.kind === "X") setTimeout(() => destroyBrick(o, true), 90); else destroyBrick(o, true);
          }
        });
      }
    };

    const hitBrick = (br: Brick, fire: boolean) => {
      br.flash = 0.15;
      if (br.kind === "S") { playBumper(); burst(br.x + br.w / 2, br.y + br.h / 2, pal.foreground, 4, 60); return; }
      br.hp -= fire ? br.hp : 1;
      if (br.hp <= 0) { playBreak(); destroyBrick(br); }
      else { playBounce(); burst(br.x + br.w / 2, br.y + br.h / 2, br.color, 5, 70); }
    };

    const applyPU = (kind: PUKind) => {
      playPowerUp();
      float(s.px, PADDLE_Y - 14, PU_META[kind].label, (pal as any)[PU_META[kind].color]);
      s.paddleGlow = 0.5;
      if (kind === "multi") {
        const src = s.balls.find(b => !b.stuck) ?? s.balls[0];
        if (!src) return;
        if (src.stuck) launch(src);
        const sp = Math.hypot(src.vx, src.vy) || speedFor();
        for (const off of [-0.5, 0.5]) {
          const a = Math.atan2(src.vy, src.vx) + off;
          s.balls.push({ x: src.x, y: src.y, vx: Math.cos(a) * sp, vy: -Math.abs(Math.sin(a) * sp), stuck: false, trail: [] });
        }
      } else if (kind === "shield") s.shield = 1;
      else s.timers[kind] = kind === "laser" ? 10 : kind === "wide" ? 12 : 8;
    };

    const loseLife = () => {
      playLoseLife();
      window.dispatchEvent(new CustomEvent("game-shake", { detail: "heavy" }));
      s.lives--; s.combo = 0; s.rally = 0;
      s.timers = { laser: 0, wide: 0, fire: 0, slow: 0 }; s.pus = []; s.lasers = [];
      burst(s.px, PADDLE_Y, pal.destructive, 30, 160);
      if (s.lives <= 0) { s.over = true; return; }
      s.balls = [newBall(true)]; s.stuckTimer = 2.2;
      showBanner(`${s.lives} ${s.lives === 1 ? "LIFE" : "LIVES"} LEFT`, 1.2);
    };

    const stepBall = (b: Ball, dt: number) => {
      const fire = s.timers.fire > 0;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < BALL_R) { b.x = BALL_R; b.vx = Math.abs(b.vx); }
      if (b.x > W - BALL_R) { b.x = W - BALL_R; b.vx = -Math.abs(b.vx); }
      if (b.y < BALL_R) { b.y = BALL_R; b.vy = Math.abs(b.vy); }
      // Paddle
      if (b.vy > 0 && b.y + BALL_R >= PADDLE_Y && b.y - BALL_R <= PADDLE_Y + PADDLE_H && Math.abs(b.x - s.px) <= s.pw / 2 + BALL_R) {
        const off = Math.max(-1, Math.min(1, (b.x - s.px) / (s.pw / 2)));
        s.rally++;
        const sp = speedFor();
        const ang = -Math.PI / 2 + off * 1.05;
        b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp;
        b.y = PADDLE_Y - BALL_R - 0.5;
        if (s.combo >= 3) float(s.px, PADDLE_Y - 10, `CHAIN ${s.combo}`, pal.primary);
        s.combo = 0; s.paddleGlow = 0.25;
        playBounce();
        burst(b.x, PADDLE_Y, pal.primary, 5, 60);
      }
      // Shield floor
      if (s.shield > 0 && b.vy > 0 && b.y + BALL_R >= H - 5) {
        b.vy = -Math.abs(b.vy); s.shield = 0; playHit();
        burst(b.x, H - 5, pal.primary, 20, 140);
        float(b.x, H - 20, "SAVED!", pal.primary);
      }
      // Bricks
      for (const br of s.bricks) {
        if (!br.alive) continue;
        const cx = Math.max(br.x, Math.min(b.x, br.x + br.w));
        const cy = Math.max(br.y, Math.min(b.y, br.y + br.h));
        const dx = b.x - cx, dy = b.y - cy;
        if (dx * dx + dy * dy > BALL_R * BALL_R) continue;
        const passThrough = fire && br.kind !== "S";
        if (!passThrough) {
          const overlapX = Math.min(b.x + BALL_R - br.x, br.x + br.w - (b.x - BALL_R));
          const overlapY = Math.min(b.y + BALL_R - br.y, br.y + br.h - (b.y - BALL_R));
          if (overlapX < overlapY) { b.vx = b.x < br.x + br.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); }
          else { b.vy = b.y < br.y + br.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy); }
        }
        hitBrick(br, fire);
        if (!passThrough) break;
      }
      // Enforce minimum vertical speed and constant speed
      const sp = speedFor();
      const cur = Math.hypot(b.vx, b.vy) || 1;
      b.vx = (b.vx / cur) * sp; b.vy = (b.vy / cur) * sp;
      if (Math.abs(b.vy) < sp * MIN_VY_RATIO) {
        const sign = b.vy >= 0 ? 1 : -1;
        b.vy = sign * sp * MIN_VY_RATIO;
        b.vx = Math.sign(b.vx || 1) * Math.sqrt(sp * sp - b.vy * b.vy);
      }
    };

    const update = (dt: number) => {
      // Paddle movement
      const keys = keysRef.current;
      const targetW = s.timers.wide > 0 ? BASE_PADDLE_W * 1.6 : BASE_PADDLE_W;
      s.pw += (targetW - s.pw) * Math.min(1, dt * 10);
      if (keys.has("ArrowLeft") || keys.has("a")) { pointerXRef.current = null; s.px -= 340 * dt; }
      if (keys.has("ArrowRight") || keys.has("d")) { pointerXRef.current = null; s.px += 340 * dt; }
      if (pointerXRef.current != null) s.px += (pointerXRef.current - s.px) * Math.min(1, dt * 22);
      s.px = Math.max(s.pw / 2, Math.min(W - s.pw / 2, s.px));

      for (const k of Object.keys(s.timers) as (keyof typeof s.timers)[]) s.timers[k] = Math.max(0, s.timers[k] - dt);
      s.paddleGlow = Math.max(0, s.paddleGlow - dt); s.flash = Math.max(0, s.flash - dt);
      if (s.bannerT > 0) { s.bannerT -= dt; if (s.bannerT <= 0) s.banner = null; }

      // Stage transition pause
      if (s.transition > 0) {
        s.transition -= dt;
        if (s.transition <= 0) loadStage(s.stage + 1);
        return;
      }

      // Launch / fire
      const fireReq = fireRequestRef.current; fireRequestRef.current = false;
      s.stuckTimer -= dt;
      for (const b of s.balls) {
        if (b.stuck) { b.x = s.px; b.y = PADDLE_Y - BALL_R - 1; if (fireReq || s.stuckTimer <= 0) { launch(b); playBounce(); } }
      }
      s.laserCooldown = Math.max(0, s.laserCooldown - dt);
      if (s.timers.laser > 0 && s.laserCooldown <= 0) {
        s.lasers.push({ x: s.px - s.pw / 2 + 4, y: PADDLE_Y }, { x: s.px + s.pw / 2 - 4, y: PADDLE_Y });
        s.laserCooldown = 0.35; playShoot();
      }
      for (const l of s.lasers) {
        l.y -= 520 * dt;
        for (const br of s.bricks) {
          if (br.alive && l.x > br.x && l.x < br.x + br.w && l.y > br.y && l.y < br.y + br.h) { hitBrick(br, false); l.y = -99; break; }
        }
      }
      s.lasers = s.lasers.filter(l => l.y > -10);

      // Balls (substeps prevent tunneling)
      const steps = 4;
      for (const b of s.balls) {
        if (b.stuck) continue;
        for (let i = 0; i < steps; i++) stepBall(b, dt / steps);
        b.trail.unshift({ x: b.x, y: b.y }); if (b.trail.length > 10) b.trail.pop();
      }
      s.balls = s.balls.filter(b => b.y < H + 20);
      if (s.balls.length === 0) loseLife();

      // Power-ups
      for (const p of s.pus) {
        p.y += 95 * dt;
        if (p.y > PADDLE_Y - 6 && p.y < PADDLE_Y + PADDLE_H + 6 && Math.abs(p.x - s.px) < s.pw / 2 + 8) { applyPU(p.kind); p.y = H + 50; }
      }
      s.pus = s.pus.filter(p => p.y < H + 20);

      // Particles & text
      for (const p of s.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.vx *= 0.98; p.life -= dt; }
      s.parts = s.parts.filter(p => p.life > 0);
      if (s.parts.length > 400) s.parts.splice(0, s.parts.length - 400);
      for (const t of s.texts) { t.y -= 28 * dt; t.life -= dt * 0.9; }
      s.texts = s.texts.filter(t => t.life > 0);
      for (const br of s.bricks) if (br.flash > 0) br.flash -= dt;

      // Stage clear
      if (!s.over && s.bricks.every(b => !b.alive || b.kind === "S")) {
        const bonus = Math.round((300 + s.stage * 150) * DIFF_BONUS[s.diff]);
        s.score += bonus + s.lives * 50;
        playLevelUp(); if ((s.stage + 1) % STAGES.length === 0) playVictory();
        showBanner(`STAGE CLEAR!  +${bonus}`, 1.8);
        for (let i = 0; i < 6; i++) burst(Math.random() * W, TOP + Math.random() * 100, [pal.primary, pal.secondary, pal.neonYellow][i % 3], 20, 180);
        s.balls = []; s.pus = []; s.lasers = []; s.transition = 1.9;
      }
    };

    const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, W, H);
      // Background grid
      ctx.strokeStyle = withAlpha(pal.accent, 0.08); ctx.lineWidth = 1;
      const off = (t / 40) % 20;
      for (let y = -20 + off; y < H; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      for (let x = 0; x <= W; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      if (s.flash > 0) { ctx.fillStyle = withAlpha(pal.neonYellow, s.flash * 0.5); ctx.fillRect(0, 0, W, H); }

      // Bricks
      for (const br of s.bricks) {
        if (!br.alive) continue;
        const pulse = br.kind === "X" ? 0.6 + Math.sin(t / 150) * 0.4 : 1;
        ctx.shadowColor = br.color; ctx.shadowBlur = br.kind === "S" ? 0 : 8 * pulse;
        if (br.kind === "S") {
          const grd = ctx.createLinearGradient(br.x, br.y, br.x, br.y + br.h);
          grd.addColorStop(0, withAlpha(pal.foreground, 0.7)); grd.addColorStop(1, withAlpha(pal.steel, 0.5));
          ctx.fillStyle = grd;
        } else {
          const alpha = br.max > 1 && br.max < 999 ? 0.45 + 0.55 * (br.hp / br.max) : 0.95;
          ctx.fillStyle = withAlpha(br.color, alpha);
        }
        roundRect(br.x, br.y, br.w, br.h, 3); ctx.fill();
        ctx.shadowBlur = 0;
        // Shine
        ctx.fillStyle = withAlpha(pal.foreground, 0.25); ctx.fillRect(br.x + 2, br.y + 1.5, br.w - 4, 2);
        if (br.flash > 0) { ctx.fillStyle = withAlpha(pal.foreground, br.flash * 5); roundRect(br.x, br.y, br.w, br.h, 3); ctx.fill(); }
        // Cracks
        if (br.max > 1 && br.max < 999 && br.hp < br.max) {
          ctx.strokeStyle = withAlpha(pal.foreground, 0.7); ctx.lineWidth = 1; ctx.beginPath();
          ctx.moveTo(br.x + br.w * 0.3, br.y); ctx.lineTo(br.x + br.w * 0.45, br.y + br.h * 0.6); ctx.lineTo(br.x + br.w * 0.38, br.y + br.h);
          if (br.max - br.hp >= 2) { ctx.moveTo(br.x + br.w * 0.7, br.y); ctx.lineTo(br.x + br.w * 0.6, br.y + br.h * 0.5); ctx.lineTo(br.x + br.w * 0.75, br.y + br.h); }
          ctx.stroke();
        }
        if (br.kind === "X") { ctx.fillStyle = pal.foreground; ctx.font = "bold 8px monospace"; ctx.textAlign = "center"; ctx.fillText("✸", br.x + br.w / 2, br.y + br.h - 3); }
      }

      // Lasers
      ctx.shadowColor = pal.secondary; ctx.shadowBlur = 8; ctx.fillStyle = pal.secondary;
      for (const l of s.lasers) ctx.fillRect(l.x - 1, l.y - 8, 2, 8);
      ctx.shadowBlur = 0;

      // Power-ups
      for (const p of s.pus) {
        const col = (pal as any)[PU_META[p.kind].color] as string;
        ctx.shadowColor = col; ctx.shadowBlur = 10;
        ctx.fillStyle = withAlpha(col, 0.9); roundRect(p.x - 11, p.y - 6, 22, 12, 6); ctx.fill();
        ctx.shadowBlur = 0; ctx.fillStyle = pal.foreground; ctx.font = "bold 8px monospace"; ctx.textAlign = "center";
        ctx.fillText(PU_META[p.kind].icon, p.x, p.y + 3);
      }

      // Shield
      if (s.shield > 0) {
        ctx.shadowColor = pal.primary; ctx.shadowBlur = 10; ctx.fillStyle = withAlpha(pal.primary, 0.6 + Math.sin(t / 120) * 0.25);
        ctx.fillRect(0, H - 4, W, 2); ctx.shadowBlur = 0;
      }

      // Paddle
      const pcol = s.timers.fire > 0 ? pal.destructive : s.timers.laser > 0 ? pal.secondary : pal.primary;
      ctx.shadowColor = pcol; ctx.shadowBlur = 12 + s.paddleGlow * 30;
      ctx.fillStyle = pcol; roundRect(s.px - s.pw / 2, PADDLE_Y, s.pw, PADDLE_H, 3.5); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = withAlpha(pal.foreground, 0.5); ctx.fillRect(s.px - s.pw / 2 + 4, PADDLE_Y + 1.5, s.pw - 8, 1.5);
      if (dragonRef.current) {
        const dv = s.px - lastPxRef.current; lastPxRef.current = s.px;
        drawMiniDragon(ctx, s.px, PADDLE_Y - 9, 26, t / 16, { facing: dv < -0.3 ? -1 : 1, tilt: Math.max(-0.3, Math.min(0.3, dv * 0.04)) });
      }
      if (s.timers.laser > 0) { ctx.fillStyle = pal.secondary; ctx.fillRect(s.px - s.pw / 2 + 2, PADDLE_Y - 4, 4, 4); ctx.fillRect(s.px + s.pw / 2 - 6, PADDLE_Y - 4, 4, 4); }

      // Balls + trails
      const fire = s.timers.fire > 0;
      const bcol = fire ? pal.destructive : pal.foreground;
      for (const b of s.balls) {
        b.trail.forEach((p, i) => {
          const a = (1 - i / b.trail.length) * 0.45;
          ctx.fillStyle = withAlpha(fire ? pal.neonYellow : pal.primary, a);
          ctx.beginPath(); ctx.arc(p.x, p.y, BALL_R * (1 - i / 14), 0, Math.PI * 2); ctx.fill();
        });
        ctx.shadowColor = fire ? pal.destructive : pal.primary; ctx.shadowBlur = 14;
        ctx.fillStyle = bcol; ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        if (b.stuck) {
          ctx.fillStyle = withAlpha(pal.foreground, 0.5 + Math.sin(t / 150) * 0.3); ctx.font = "bold 9px monospace"; ctx.textAlign = "center";
          ctx.fillText("TAP / SPACE TO LAUNCH", W / 2, PADDLE_Y - 40);
        }
      }

      // Particles
      for (const p of s.parts) {
        ctx.fillStyle = withAlpha(p.color, Math.max(0, p.life / p.max));
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      // Floating text
      ctx.textAlign = "center"; ctx.font = "bold 10px monospace";
      for (const tx of s.texts) {
        ctx.fillStyle = withAlpha(tx.color, Math.min(1, tx.life * 1.5));
        ctx.shadowColor = tx.color; ctx.shadowBlur = 6; ctx.fillText(tx.text, tx.x, tx.y); ctx.shadowBlur = 0;
      }
      // Banner
      if (s.banner) {
        const a = Math.min(1, s.bannerT * 2);
        ctx.fillStyle = withAlpha("hsl(230 30% 5%)", 0.65 * a); ctx.fillRect(0, H / 2 - 22, W, 40);
        ctx.fillStyle = withAlpha(pal.neonYellow, a); ctx.shadowColor = pal.neonYellow; ctx.shadowBlur = 10;
        ctx.font = "bold 12px monospace"; ctx.fillText(s.banner, W / 2, H / 2 + 2); ctx.shadowBlur = 0;
      }
    };

    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      update(dt);
      draw(now);
      hudAcc += dt;
      if (hudAcc > 0.1) {
        hudAcc = 0;
        const effects = (Object.entries(s.timers) as [PUKind, number][]).filter(([, v]) => v > 0).map(([kind, left]) => ({ kind, left }));
        if (s.shield > 0) effects.push({ kind: "shield", left: 0 });
        setHud({ score: s.score, lives: s.lives, stage: s.stage + 1, combo: s.combo, effects, banner: s.banner });
      }
      if (s.over) {
        playGameOver();
        setFinal({ score: s.score, stage: s.stage + 1, bricks: s.bricksBroken, bestCombo: s.bestCombo, win: s.stage >= STAGES.length });
        setGameOver(true);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [started, gameOver, boardScale, launch, loadStage, newBall, speedFor]);

  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      onGameOver(final.score, Math.round((Date.now() - startTimeRef.current) / 1000));
    }
  }, [gameOver, final.score, onGameOver]);

  if (!started) {
    return (
      <div className="text-center space-y-3 py-4">
        <p className="text-6xl leading-none animate-float">💥</p>
        <p className="font-display text-2xl sm:text-3xl text-foreground tracking-wide">CYBER SMASH</p>
        <p className="text-sm text-muted-foreground max-w-sm mx-auto">Smash through 6 neon wall formations. Catch power-ups, chain combos, and blow up explosive bricks!</p>
        <div className="flex flex-wrap justify-center gap-1.5 text-[11px] font-display tracking-wider">
          {PU_KINDS.map(k => (
            <span key={k} title={PU_META[k].label} className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-muted-foreground">
              <span className="sm:hidden">{PU_META[k].icon}</span>
              <span className="hidden sm:inline">{PU_META[k].icon} · {PU_META[k].label}</span>
            </span>
          ))}
        </div>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} locked={!!hatchDifficulty} />
        <button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">SMASH</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0 gap-2">
        <span className="whitespace-nowrap">{"❤️".repeat(Math.max(0, hud.lives))}</span>
        <span className="font-display text-xs tracking-widest text-primary">STAGE {hud.stage}</span>
        {hud.combo >= 3 && <span className="font-display text-xs text-neon-yellow flex items-center gap-1"><Zap className="w-3 h-3" />{hud.combo}x</span>}
        <span className="font-display text-neon-yellow">🏆 {hud.score}</span>
      </div>
      {hud.effects.length > 0 && !gameOver && (
        <div className="flex justify-center gap-2 flex-shrink-0">
          {hud.effects.map(e => (
            <span key={e.kind} className="rounded-full bg-muted/60 border border-primary/40 px-2 py-0.5 font-display text-[10px] tracking-wider text-foreground">
              {PU_META[e.kind].label}{e.left > 0 ? ` ${Math.ceil(e.left)}s` : ""}
            </span>
          ))}
        </div>
      )}
      {!gameOver && (
        <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
          <div ref={containerRef} className="relative rounded-xl border border-secondary/30 overflow-hidden bg-background touch-none" style={{ width: W, height: H, transform: `scale(${boardScale})`, transformOrigin: "center center" }}>
            <canvas ref={canvasRef} style={{ width: W, height: H, display: "block" }} />
          </div>
        </div>
      )}
      {!gameOver && <BreakoutPaddleButtons g={g} pointerXRef={pointerXRef} fireRef={fireRequestRef} />}
      {gameOver && (
        <GameOverScreen
          gameId={gameId || "breakout"}
          score={final.score}
          isWin={final.win}
          statLine={`Stage ${final.stage} • ${final.bricks} bricks • Best combo ${final.bestCombo}x`}
          onRestart={restart}
          skipSave
        />
      )}
    </div>
  );
}

function BreakoutPaddleButtons({ g, pointerXRef, fireRef }: {
  g: React.MutableRefObject<{ px: number; pw: number }>;
  pointerXRef: React.MutableRefObject<number | null>;
  fireRef: React.MutableRefObject<boolean>;
}) {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; } };
  const startMove = (dir: number) => {
    stop(); pointerXRef.current = null; fireRef.current = true;
    intervalRef.current = setInterval(() => {
      const s = g.current; s.px = Math.max(s.pw / 2, Math.min(W - s.pw / 2, s.px + dir * 6));
    }, 16);
  };
  useEffect(() => stop, []);
  const cls = "touch-none w-14 h-14 md:w-16 md:h-16 rounded-full bg-muted/60 border border-primary/30 flex items-center justify-center active:bg-primary/30";
  return (
    <div className="flex items-center justify-center gap-8 py-2 flex-shrink-0">
      <button className={cls} aria-label="Move left" onPointerDown={() => startMove(-1)} onPointerUp={stop} onPointerLeave={stop}><ChevronLeft className="w-6 h-6 text-foreground" /></button>
      <button className={cls} aria-label="Move right" onPointerDown={() => startMove(1)} onPointerUp={stop} onPointerLeave={stop}><ChevronRight className="w-6 h-6 text-foreground" /></button>
    </div>
  );
}
