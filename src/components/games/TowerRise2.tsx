import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";
import { useScreenShake } from "@/hooks/use-screen-shake";
import { fireConfetti } from "@/lib/confetti";
import towerRise2Logo from "@/assets/tower-rise-2-logo.png";

const W = 300, H = 500;

/* ────────────────────── LEVEL CONFIGS ────────────────────── */

interface LevelConfig {
  name: string;
  subtitle: string;
  narrative: string;
  target: number;
  startSpeed: number;
  startBlockW: number;
  bgGradient: [string, string, string];
  groundColor: string;
  blockColors: string[];
  // Mechanic flags
  wind?: boolean;
  sway?: boolean;
  movingPlatform?: boolean;
  // Theme variant chosen randomly
  variants: { bg: (ctx: CanvasRenderingContext2D, frame: number) => void }[];
}

/* Background drawing helpers */
function drawStars(ctx: CanvasRenderingContext2D, frame: number, count: number) {
  for (let i = 0; i < count; i++) {
    const x = (i * 137.5 + 50) % W;
    const y = (i * 97.3 + 20) % H;
    const twinkle = Math.sin(frame * 0.03 + i) * 0.3 + 0.7;
    ctx.fillStyle = `rgba(255,255,255,${twinkle})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }
}

function drawClouds(ctx: CanvasRenderingContext2D, frame: number, color: string, count: number) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const baseX = ((i * 173 + frame * 0.15) % (W + 100)) - 50;
    const baseY = 60 + (i * 83) % (H - 200);
    ctx.beginPath();
    ctx.arc(baseX, baseY, 18, 0, Math.PI * 2);
    ctx.arc(baseX + 20, baseY - 6, 14, 0, Math.PI * 2);
    ctx.arc(baseX + 35, baseY, 16, 0, Math.PI * 2);
    ctx.fill();
  }
}

const LEVELS: LevelConfig[] = [
  {
    name: "Foundation",
    subtitle: "Desert Construction",
    narrative: "Build the foundation. Every tower starts somewhere.",
    target: 12,
    startSpeed: 1.8,
    startBlockW: 85,
    bgGradient: ["#d4a056", "#c2884a", "#8b6235"],
    groundColor: "#6d4c28",
    blockColors: ["#e8a84c", "#d4913a", "#c07830", "#a86428", "#bf8840", "#d49a48", "#c48838", "#b87030"],
    variants: [{
      bg: (ctx, frame) => {
        // Desert horizon with cacti silhouettes
        ctx.fillStyle = "#5a3e1b";
        ctx.fillRect(0, H - 40, W, 40);
        // Cacti
        ctx.fillStyle = "#3d5a2a";
        [40, 130, 240].forEach((cx, i) => {
          const h = 25 + i * 5;
          ctx.fillRect(cx, H - 40 - h, 6, h);
          ctx.fillRect(cx - 8, H - 40 - h + 8, 8, 4);
          ctx.fillRect(cx + 6, H - 40 - h + 14, 8, 4);
        });
        // Sun
        const sunY = 50 + Math.sin(frame * 0.005) * 5;
        ctx.beginPath(); ctx.arc(250, sunY, 20, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,200,50,0.8)"; ctx.fill();
      }
    }]
  },
  {
    name: "Skyline",
    subtitle: "City at Dusk",
    narrative: "The city rises beneath you. Don't look down.",
    target: 18,
    startSpeed: 2.2,
    startBlockW: 78,
    bgGradient: ["#1a0533", "#4a1a6b", "#c44b8b"],
    groundColor: "#2a1a3a",
    blockColors: ["#9c27b0", "#e91e63", "#673ab7", "#f06292", "#ab47bc", "#ce93d8", "#f48fb1", "#ba68c8"],
    wind: true,
    variants: [{
      bg: (ctx, frame) => {
        // City skyline silhouette
        ctx.fillStyle = "#0a0515";
        const blds = [
          [10, 60], [30, 90], [55, 70], [80, 110], [110, 55], [135, 85],
          [160, 100], [185, 65], [210, 80], [235, 95], [260, 70], [280, 50]
        ];
        blds.forEach(([x, h]) => {
          ctx.fillRect(x, H - 35 - h, 18, h + 35);
          // lit windows
          ctx.fillStyle = `rgba(255,220,100,${0.3 + Math.sin(frame * 0.02 + x) * 0.2})`;
          for (let wy = H - 30 - h + 8; wy < H - 20; wy += 12) {
            for (let wx = x + 3; wx < x + 16; wx += 6) {
              if (Math.sin(wx * wy * 0.1 + frame * 0.01) > 0)
                ctx.fillRect(wx, wy, 3, 5);
            }
          }
          ctx.fillStyle = "#0a0515";
        });
      }
    }]
  },
  {
    name: "Stratosphere",
    subtitle: "Above the Clouds",
    narrative: "Thin air. Steady hands. The clouds are below you now.",
    target: 22,
    startSpeed: 2.6,
    startBlockW: 72,
    bgGradient: ["#0d1b3e", "#2a5298", "#7ec8e3"],
    groundColor: "#c8dde8",
    blockColors: ["#81d4fa", "#4fc3f7", "#29b6f6", "#03a9f4", "#0288d1", "#b3e5fc", "#e1f5fe", "#4dd0e1"],
    sway: true,
    variants: [{
      bg: (ctx, frame) => {
        drawClouds(ctx, frame, "rgba(255,255,255,0.15)", 8);
        // Frosty particles
        for (let i = 0; i < 12; i++) {
          const x = (i * 47 + frame * 0.3) % W;
          const y = (i * 71 + frame * 0.5) % H;
          ctx.fillStyle = `rgba(200,230,255,${0.3 + Math.sin(frame * 0.05 + i) * 0.2})`;
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }]
  },
  {
    name: "Orbit",
    subtitle: "Space Station",
    narrative: "Final frontier. One more stack and you're a Tower Master.",
    target: 25,
    startSpeed: 3.0,
    startBlockW: 68,
    bgGradient: ["#000010", "#0a0025", "#15003a"],
    groundColor: "#1a1a2e",
    blockColors: ["#78909c", "#b0bec5", "#90a4ae", "#607d8b", "#546e7a", "#cfd8dc", "#455a64", "#37474f"],
    movingPlatform: true,
    variants: [{
      bg: (ctx, frame) => {
        drawStars(ctx, frame, 60);
        // Earth glow at bottom
        const earthGrad = ctx.createRadialGradient(W / 2, H + 80, 20, W / 2, H + 80, 160);
        earthGrad.addColorStop(0, "rgba(30,100,255,0.4)");
        earthGrad.addColorStop(0.5, "rgba(30,80,200,0.15)");
        earthGrad.addColorStop(1, "transparent");
        ctx.fillStyle = earthGrad; ctx.fillRect(0, H - 100, W, 100);
      }
    }]
  }
];

/* ────────────────────── TYPES ────────────────────── */

interface Block { x: number; y: number; w: number; h: number; falling: boolean; vy: number; squish?: number }
interface Debris { x: number; y: number; w: number; h: number; vx: number; vy: number; rot: number; vr: number; color: string; life: number }
interface SmokePuff { x: number; y: number; r: number; alpha: number; vx: number; vy: number }
interface Sparkle { x: number; y: number; vx: number; vy: number; color: string; life: number; size: number }

/* ────────────────────── COMPONENT ────────────────────── */

export default function TowerRise2({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const { shakeClass, triggerShake } = useScreenShake();

  const [phase, setPhase] = useState<"menu" | "playing" | "levelComplete" | "victory" | "gameOver">("menu");
  const [level, setLevel] = useState(0);
  const [score, setScore] = useState(0);
  const [displayLevel, setDisplayLevel] = useState(0);

  const s = useRef({
    tower: [] as Block[],
    craneX: 0, craneDir: 1,
    dropping: null as Block | null,
    score: 0, over: false,
    speed: LEVELS[0].startSpeed,
    blockW: LEVELS[0].startBlockW,
    scrollY: 0,
    frame: 0,
    // UX
    perfectStreak: 0, perfectFlash: 0,
    sparkles: [] as Sparkle[],
    // Collapse
    collapsing: false, collapseDelay: 0,
    debris: [] as Debris[], smoke: [] as SmokePuff[],
    failBlock: null as (Block & { vx: number; rot: number; vr: number; color: string }) | null,
    towerFall: [] as { block: Block; vx: number; vy: number; rot: number; vr: number; color: string; delay: number }[],
    // Wind
    windTimer: 0, windDir: 0, windActive: false,
    // Sway
    swayAngle: 0,
    // Moving platform
    platformOffset: 0, platformDir: 1,
  });

  const resetLevel = useCallback((lvl: number) => {
    const cfg = LEVELS[lvl];
    s.current = {
      tower: [], craneX: 0, craneDir: 1, dropping: null,
      score: s.current.score, over: false,
      speed: cfg.startSpeed, blockW: cfg.startBlockW, scrollY: 0,
      frame: 0,
      perfectStreak: 0, perfectFlash: 0, sparkles: [],
      collapsing: false, collapseDelay: 0, debris: [], smoke: [],
      failBlock: null, towerFall: [],
      windTimer: 0, windDir: 0, windActive: false,
      swayAngle: 0,
      platformOffset: 0, platformDir: 1,
    };
  }, []);

  const startGame = useCallback(() => {
    s.current.score = 0;
    setScore(0);
    setLevel(0);
    setDisplayLevel(0);
    resetLevel(0);
    savedRef.current = false;
    startRef.current = Date.now();
    setPhase("playing");
  }, [resetLevel]);

  const advanceLevel = useCallback(() => {
    const nextLvl = level + 1;
    if (nextLvl >= LEVELS.length) {
      // Victory!
      setPhase("victory");
      fireConfetti();
      playScore();
      if (!savedRef.current) {
        savedRef.current = true;
        onGameOver(s.current.score, Math.floor((Date.now() - startRef.current) / 1000));
      }
      return;
    }
    setPhase("levelComplete");
    playScore();
    setTimeout(() => {
      setLevel(nextLvl);
      setDisplayLevel(nextLvl);
      resetLevel(nextLvl);
      setPhase("playing");
    }, 2000);
  }, [level, resetLevel, onGameOver]);

  // Main game loop
  useEffect(() => {
    if (phase !== "playing") return;
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    const st = s.current;
    const cfg = LEVELS[level];

    const onClick = () => {
      if (st.dropping || st.over) return;
      const dropY = 30 + st.scrollY;
      st.dropping = { x: st.craneX, y: dropY, w: st.blockW, h: 25, falling: true, vy: 0 };
    };
    c.addEventListener("click", onClick);
    c.addEventListener("touchstart", onClick, { passive: true });

    let raf: number;
    const loop = () => {
      st.frame++;

      // ── WIND MECHANIC ──
      if (cfg.wind && !st.collapsing) {
        st.windTimer++;
        if (st.windTimer > 120 && !st.windActive) {
          st.windActive = true;
          st.windDir = Math.random() > 0.5 ? 0.3 : -0.3;
          st.windTimer = 0;
        }
        if (st.windActive && st.windTimer > 60) {
          st.windActive = false;
          st.windDir = 0;
          st.windTimer = 0;
        }
      }

      // ── SWAY MECHANIC ──
      if (cfg.sway && st.tower.length > 5 && !st.collapsing) {
        st.swayAngle = Math.sin(st.frame * 0.015) * Math.min(0.02, st.tower.length * 0.002);
      }

      // ── MOVING PLATFORM ──
      if (cfg.movingPlatform && !st.collapsing) {
        st.platformOffset += 0.3 * st.platformDir;
        if (Math.abs(st.platformOffset) > 25) st.platformDir *= -1;
      }

      // crane movement
      if (!st.dropping && !st.collapsing) {
        st.craneX += st.speed * st.craneDir;
        if (st.craneX + st.blockW > W) st.craneDir = -1;
        if (st.craneX < 0) st.craneDir = 1;
      }

      // dropping block
      if (st.dropping && !st.collapsing) {
        st.dropping.vy += 0.3;
        st.dropping.y += st.dropping.vy;

        // Apply wind to dropping block
        if (cfg.wind && st.windActive) {
          st.dropping.x += st.windDir;
        }

        const platformX = cfg.movingPlatform ? st.platformOffset : 0;
        const landY = st.tower.length === 0 ? H - 25 : st.tower[st.tower.length - 1].y - 25;

        if (st.dropping.y >= landY) {
          st.dropping.y = landY;
          st.dropping.falling = false;

          if (st.tower.length > 0) {
            const prev = st.tower[st.tower.length - 1];
            const prevX = prev.x + platformX;
            const dropX = st.dropping.x;
            const overlap = Math.min(dropX + st.dropping.w, prevX + prev.w) - Math.max(dropX, prevX);

            if (overlap <= 0) {
              // ── FAIL ──
              st.over = true;
              playHit();
              triggerShake("heavy");

              const failColor = cfg.blockColors[st.tower.length % cfg.blockColors.length];
              const failDir = dropX > (prevX + prev.w / 2) ? 1 : -1;
              st.failBlock = {
                ...st.dropping, y: st.dropping.y + st.scrollY,
                vx: failDir * (2 + Math.random() * 2), rot: 0, vr: failDir * (0.05 + Math.random() * 0.08), color: failColor,
              };
              for (let i = 0; i < 6; i++) {
                st.smoke.push({ x: dropX + st.dropping.w / 2 + (Math.random() - 0.5) * 30, y: landY + st.scrollY, r: 4 + Math.random() * 8, alpha: 0.6, vx: (Math.random() - 0.5) * 1.5, vy: -0.5 - Math.random() * 1.5 });
              }
              st.towerFall = st.tower.map((b, i) => ({
                block: { ...b, y: b.y + st.scrollY }, vx: (Math.random() - 0.5) * 3, vy: 0, rot: 0, vr: (Math.random() - 0.5) * 0.1,
                color: cfg.blockColors[i % cfg.blockColors.length], delay: (st.tower.length - 1 - i) * 4 + 20,
              }));
              st.collapsing = true; st.collapseDelay = 0; st.dropping = null; st.tower = [];
              if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
              setTimeout(() => { playGameOver(); setPhase("gameOver"); }, 1800);
              raf = requestAnimationFrame(loop);
              return;
            }

            // ── SUCCESS ──
            // Check for perfect alignment
            const alignDiff = Math.abs(overlap - prev.w);
            const isPerfect = alignDiff < 4;

            if (isPerfect) {
              st.perfectStreak++;
              st.perfectFlash = 15;
              // Don't trim block on perfect
            } else {
              st.perfectStreak = 0;
              st.blockW = Math.max(20, overlap);
            }

            // Sparkles
            for (let i = 0; i < (isPerfect ? 12 : 5); i++) {
              st.sparkles.push({
                x: dropX + st.dropping.w / 2 + (Math.random() - 0.5) * st.dropping.w,
                y: landY + st.scrollY,
                vx: (Math.random() - 0.5) * 3,
                vy: -1 - Math.random() * 3,
                color: isPerfect ? "rgba(255,255,100,1)" : cfg.blockColors[Math.floor(Math.random() * cfg.blockColors.length)],
                life: 40, size: isPerfect ? 3 : 2,
              });
            }

            triggerShake(isPerfect ? "medium" : "light");
          }

          // Squish animation
          st.dropping.squish = 6;

          st.tower.push({ ...st.dropping });
          const streakMultiplier = Math.max(1, st.perfectStreak);
          const points = 10 * streakMultiplier;
          st.score += points;

          // Progressive speed
          const progress = st.tower.length / cfg.target;
          const speedMult = progress < 0.6 ? 1 + progress * 1.5 : 1 + 0.6 * 1.5;
          st.speed = Math.min(6, cfg.startSpeed * speedMult);

          playScore();
          setScore(st.score);
          st.dropping = null;

          if (st.tower.length > 15) st.scrollY = -(st.tower.length - 15) * 25;

          // Check level complete
          if (st.tower.length >= cfg.target) {
            advanceLevel();
            raf = requestAnimationFrame(loop);
            return;
          }
        }
      }

      // ── COLLAPSE ANIMATION ──
      if (st.collapsing) {
        st.collapseDelay++;
        if (st.failBlock) {
          st.failBlock.vy = (st.failBlock.vy || 0) + 0.25;
          st.failBlock.x += st.failBlock.vx; st.failBlock.y += st.failBlock.vy; st.failBlock.rot += st.failBlock.vr;
          if (st.failBlock.y > H - 10) {
            for (let i = 0; i < 4; i++) st.debris.push({ x: st.failBlock.x + Math.random() * st.failBlock.w, y: H - 10, w: 6 + Math.random() * 8, h: 4 + Math.random() * 6, vx: (Math.random() - 0.5) * 4, vy: -2 - Math.random() * 3, rot: 0, vr: (Math.random() - 0.5) * 0.2, color: st.failBlock.color, life: 60 });
            for (let i = 0; i < 5; i++) st.smoke.push({ x: st.failBlock.x + st.failBlock.w / 2 + (Math.random() - 0.5) * 40, y: H - 8, r: 6 + Math.random() * 10, alpha: 0.5, vx: (Math.random() - 0.5) * 2, vy: -0.8 - Math.random() });
            st.failBlock = null;
          }
        }
        st.towerFall.forEach((tf) => {
          if (st.collapseDelay < tf.delay) return;
          tf.vy += 0.3; tf.block.x += tf.vx; tf.block.y += tf.vy; tf.rot += tf.vr;
          if (tf.block.y > H - 10 && tf.vy > 0 && tf.delay !== -1) {
            tf.delay = -1;
            for (let i = 0; i < 3; i++) st.smoke.push({ x: tf.block.x + tf.block.w / 2 + (Math.random() - 0.5) * 20, y: H - 8, r: 5 + Math.random() * 8, alpha: 0.4, vx: (Math.random() - 0.5) * 1.5, vy: -0.5 - Math.random() });
          }
        });
        st.debris.forEach((d) => { d.vy += 0.2; d.x += d.vx; d.y += d.vy; d.rot += d.vr; d.life--; if (d.y > H - 5) { d.y = H - 5; d.vy *= -0.3; d.vx *= 0.7; } });
        st.debris = st.debris.filter(d => d.life > 0);
        st.smoke.forEach((p) => { p.x += p.vx; p.y += p.vy; p.r += 0.3; p.alpha -= 0.012; });
        st.smoke = st.smoke.filter(p => p.alpha > 0);
      }

      // Sparkle physics
      st.sparkles.forEach(sp => { sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.08; sp.life--; });
      st.sparkles = st.sparkles.filter(sp => sp.life > 0);

      // Squish animation tick
      st.tower.forEach(b => { if (b.squish && b.squish > 0) b.squish--; });

      // Perfect flash decay
      if (st.perfectFlash > 0) st.perfectFlash--;

      // ── DRAW ──
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, cfg.bgGradient[0]);
      grad.addColorStop(0.5, cfg.bgGradient[1]);
      grad.addColorStop(1, cfg.bgGradient[2]);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      // Level-specific background
      cfg.variants[0].bg(ctx, st.frame);

      // ground
      ctx.fillStyle = cfg.groundColor;
      const gx = cfg.movingPlatform ? st.platformOffset : 0;
      ctx.fillRect(0 + gx, H - 5, W, 5);

      // ── Progress bar ──
      const progressPct = Math.min(1, st.tower.length / cfg.target);
      const barH = H - 40;
      const barX = W - 12;
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      ctx.fillRect(barX, 20, 6, barH);
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.fillRect(barX, 20 + barH * (1 - progressPct), 6, barH * progressPct);
      // Target marker
      ctx.fillStyle = "#fff";
      ctx.font = "8px monospace";
      ctx.fillText(`${st.tower.length}/${cfg.target}`, barX - 22, 16);

      // ── SWAY TRANSFORM ──
      if (cfg.sway && st.swayAngle !== 0 && !st.collapsing) {
        ctx.save();
        ctx.translate(W / 2, H - 5);
        ctx.rotate(st.swayAngle);
        ctx.translate(-W / 2, -(H - 5));
      }

      // tower
      if (!st.collapsing) {
        const px = cfg.movingPlatform ? st.platformOffset : 0;
        st.tower.forEach((b, i) => {
          const sy = b.y + st.scrollY;
          if (sy < -30 || sy > H + 30) return;
          const sq = b.squish || 0;
          const squishY = sq > 0 ? sq * 0.5 : 0;
          const squishH = sq > 0 ? -sq * 0.8 : 0;
          ctx.fillStyle = cfg.blockColors[i % cfg.blockColors.length];
          ctx.fillRect(b.x + px, sy + squishY, b.w, b.h - 2 + squishH);
          ctx.fillStyle = "rgba(0,0,0,0.2)";
          ctx.fillRect(b.x + px, sy + b.h - 4 + squishY + squishH, b.w, 2);

          // Chrome glow edges for orbit level
          if (level === 3) {
            ctx.strokeStyle = `rgba(200,220,255,${0.3 + Math.sin(st.frame * 0.05 + i) * 0.2})`;
            ctx.lineWidth = 1;
            ctx.strokeRect(b.x + px, sy + squishY, b.w, b.h - 2 + squishH);
          }
        });
      }

      if (cfg.sway && st.swayAngle !== 0 && !st.collapsing) {
        ctx.restore();
      }

      // Collapsing tower
      st.towerFall.forEach((tf) => {
        if (st.collapseDelay < tf.delay && tf.delay !== -1) {
          ctx.fillStyle = tf.color;
          ctx.fillRect(tf.block.x, tf.block.y, tf.block.w, tf.block.h - 2);
          ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.fillRect(tf.block.x, tf.block.y + tf.block.h - 4, tf.block.w, 2);
          return;
        }
        ctx.save();
        ctx.translate(tf.block.x + tf.block.w / 2, tf.block.y + tf.block.h / 2);
        ctx.rotate(tf.rot);
        ctx.fillStyle = tf.color;
        ctx.fillRect(-tf.block.w / 2, -tf.block.h / 2, tf.block.w, tf.block.h - 2);
        ctx.restore();
      });

      // Failed block
      if (st.failBlock) {
        ctx.save();
        ctx.translate(st.failBlock.x + st.failBlock.w / 2, st.failBlock.y + st.failBlock.h / 2);
        ctx.rotate(st.failBlock.rot);
        ctx.fillStyle = st.failBlock.color;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(-st.failBlock.w / 2, -st.failBlock.h / 2, st.failBlock.w, st.failBlock.h - 2);
        ctx.globalAlpha = 1;
        ctx.restore();
      }

      // Debris
      st.debris.forEach((d) => {
        ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
        ctx.globalAlpha = d.life / 60; ctx.fillStyle = d.color;
        ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h); ctx.globalAlpha = 1; ctx.restore();
      });

      // Smoke
      st.smoke.forEach((p) => {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(180,160,140,${p.alpha})`; ctx.fill();
      });

      // Sparkles
      st.sparkles.forEach((sp) => {
        ctx.globalAlpha = sp.life / 40;
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - sp.size / 2, sp.y - sp.size / 2, sp.size, sp.size);
        ctx.globalAlpha = 1;
      });

      // Perfect flash
      if (st.perfectFlash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${st.perfectFlash / 30})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Dropping block
      if (st.dropping) {
        const sy = st.dropping.y + st.scrollY;
        ctx.fillStyle = cfg.blockColors[st.tower.length % cfg.blockColors.length];
        ctx.fillRect(st.dropping.x, sy, st.dropping.w, st.dropping.h - 2);
      }

      // Crane indicator
      if (!st.dropping && !st.over) {
        const craneY = 20;
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.fillRect(st.craneX, craneY, st.blockW, 25);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(st.craneX, craneY, st.blockW, 25);
        ctx.strokeStyle = "rgba(255,255,255,0.1)"; ctx.setLineDash([3, 5]);
        ctx.beginPath(); ctx.moveTo(st.craneX + st.blockW / 2, craneY + 25); ctx.lineTo(st.craneX + st.blockW / 2, H); ctx.stroke();
        ctx.setLineDash([]);
      }

      // Wind indicator
      if (cfg.wind && st.windActive) {
        ctx.font = "16px sans-serif";
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.fillText(st.windDir > 0 ? "💨→" : "←💨", st.windDir > 0 ? W - 50 : 10, 60);
      }

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 18px monospace";
      ctx.fillText(`${st.score}`, 10, 18);
      ctx.font = "10px monospace";
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.fillText(`LV${level + 1} · ${cfg.name}`, 10, 32);

      // Perfect streak
      if (st.perfectStreak >= 2) {
        ctx.font = "bold 14px monospace";
        ctx.fillStyle = "rgba(255,255,100,0.9)";
        ctx.fillText(`PERFECT x${st.perfectStreak}!`, W / 2 - 45, 55);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); c.removeEventListener("touchstart", onClick); };
  }, [phase, level, advanceLevel, triggerShake, onGameOver]);

  const retryLevel = useCallback(() => {
    // Keep accumulated score from previous levels
    const prevLevelScore = LEVELS.slice(0, level).reduce((sum, l) => sum + l.target * 10, 0);
    s.current.score = prevLevelScore;
    setScore(prevLevelScore);
    resetLevel(level);
    savedRef.current = false;
    startRef.current = Date.now();
    setPhase("playing");
  }, [level, resetLevel]);

  const cfg = LEVELS[level];

  return (
    <div className={`flex flex-col items-center gap-3 ${shakeClass}`}>
      <canvas ref={canvasRef} width={W} height={H} className={`rounded-lg border border-border w-full max-h-[70vh] ${phase !== "playing" ? "hidden" : ""}`} style={{ aspectRatio: `${W}/${H}` }} />

      {phase === "menu" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-3">
          <img src={towerRise2Logo} alt="Tower Rise 2" className="mx-auto h-28 w-auto drop-shadow-lg" />
          <p className="font-display text-lg text-foreground">Tower Rise 2</p>
          <p className="text-muted-foreground text-sm">4 levels. Escalating challenge. Can you reach orbit?</p>
          <p className="text-muted-foreground text-xs">Tap to drop blocks and build your tower!</p>
          <button onClick={startGame} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">START CAMPAIGN</button>
        </motion.div>
      )}

      {phase === "levelComplete" && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-xl text-neon-yellow">✨ LEVEL COMPLETE ✨</p>
          <p className="text-muted-foreground text-sm">{cfg.name} cleared!</p>
          <p className="text-foreground font-display">Score: {score}</p>
          <p className="text-muted-foreground text-xs animate-pulse">Loading next level...</p>
        </motion.div>
      )}

      {phase === "victory" && (
        <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-3">
          <p className="font-display text-2xl text-neon-yellow">🏆 TOWER MASTER 🏆</p>
          <p className="text-foreground text-lg">Final Score: {score}</p>
          <p className="text-muted-foreground text-sm">You conquered all 4 levels!</p>
          <button onClick={startGame} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">PLAY AGAIN</button>
        </motion.div>
      )}

      {phase === "gameOver" && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-lg text-foreground">Level {level + 1}: {cfg.name}</p>
          <p className="text-foreground font-display">Score: {score}</p>
          <div className="flex gap-3 justify-center">
            <button onClick={retryLevel} className="px-5 py-2 bg-primary text-primary-foreground rounded-lg font-display text-sm">RETRY LEVEL</button>
            <button onClick={startGame} className="px-5 py-2 bg-muted text-muted-foreground rounded-lg font-display text-sm">RESTART</button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
