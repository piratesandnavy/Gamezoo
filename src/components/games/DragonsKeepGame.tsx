import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, ChevronUp, Sword } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import GameOverScreen from "@/components/games/GameOverScreen";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import ControlHint from "@/components/games/ControlHint";
import { useScreenShake } from "@/hooks/use-screen-shake";
import { playCapture, playHit, playScore, playGameOver, playMove, playVictory } from "@/lib/game-sounds";
import { fireConfetti } from "@/lib/confetti";

const W = 500, H = 320;
const GRAVITY = 0.5;
const GROUND_Y = H - 40;

interface Enemy { x: number; y: number; w: number; h: number; type: "skeleton" | "bat" | "dragon"; hp: number; maxHp: number; dir: number; vy: number; hit: number; introduced?: boolean; }
interface Platform { x: number; y: number; w: number; }
interface Coin { x: number; y: number; taken: boolean; }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number; }
interface Star { x: number; y: number; brightness: number; speed: number; }

interface GameState {
  px: number; py: number; vx: number; vy: number; onGround: boolean;
  hp: number; maxHp: number; xp: number; level: number; score: number; attacking: number;
  camX: number; facing: number; invuln: number;
  combo: number; maxCombo: number; distance: number;
  hitFlash: number; levelUpFlash: number;
  platforms: Platform[]; enemies: Enemy[]; coins: Coin[];
  particles: Particle[]; stars: Star[];
  gameOver: boolean;
}

export default function DragonsKeepGame({ gameId, onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [hud, setHud] = useState({ hp: 10, maxHp: 10, xp: 0, level: 1, combo: 0, distance: 0 });
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const keysRef = useRef(new Set<string>());
  const stateRef = useRef<GameState | null>(null);
  const { shakeClass, triggerShake } = useScreenShake();

  // Responsive canvas scaling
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

  const init = useCallback((): GameState => {
    const platforms: Platform[] = [];
    const enemies: Enemy[] = [];
    const coins: Coin[] = [];
    const stars: Star[] = [];
    const sm = difficulty.speedMultiplier;
    const em = difficulty.enemyMultiplier;
    const fm = difficulty.forgivenessMultiplier;

    // Generate parallax stars
    for (let i = 0; i < 60; i++) {
      stars.push({ x: Math.random() * 3000, y: Math.random() * (H - 60), brightness: 0.3 + Math.random() * 0.7, speed: 0.02 + Math.random() * 0.05 });
    }

    // Generate world
    for (let i = 0; i < 80; i++) {
      const px = 200 + i * 160 + Math.random() * 100;
      const py = GROUND_Y - 40 - Math.random() * 100;
      platforms.push({ x: px, y: py, w: 60 + Math.random() * 60 });
      if (Math.random() > 0.35) coins.push({ x: px + 20, y: py - 20, taken: false });
    }

    const enemyCount = Math.round(35 * em);
    for (let i = 0; i < enemyCount; i++) {
      const ex = 400 + i * (300 / em) + Math.random() * 200;
      const types: Enemy["type"][] = ["skeleton", "skeleton", "bat", "bat", "skeleton"];
      const t = types[Math.floor(Math.random() * types.length)];
      const baseHp = t === "skeleton" ? 3 : 2;
      const hp = Math.round(baseHp * sm);
      enemies.push({ x: ex, y: t === "bat" ? GROUND_Y - 80 - Math.random() * 60 : GROUND_Y - 28, w: 24, h: 28, type: t, hp, maxHp: hp, dir: -1, vy: 0, hit: 0 });
    }

    // Boss dragons
    for (let i = 0; i < 5; i++) {
      const bossHp = Math.round((10 + i * 5) * sm);
      enemies.push({ x: 2000 + i * 2200, y: GROUND_Y - 50, w: 48, h: 40, type: "dragon", hp: bossHp, maxHp: bossHp, dir: -1, vy: 0, hit: 0, introduced: false });
    }

    const startHp = Math.round(10 * fm);
    return {
      px: 50, py: GROUND_Y - 24, vx: 0, vy: 0, onGround: false,
      hp: startHp, maxHp: startHp, xp: 0, level: 1, score: 0, attacking: 0,
      camX: 0, facing: 1, invuln: 0,
      combo: 0, maxCombo: 0, distance: 0,
      hitFlash: 0, levelUpFlash: 0,
      platforms, enemies, coins, particles: [], stars,
      gameOver: false,
    };
  }, [difficulty]);

  const restart = useCallback(() => {
    savedRef.current = false;
    startRef.current = Date.now();
    stateRef.current = null;
    setScore(0);
    setHud({ hp: 10, maxHp: 10, xp: 0, level: 1, combo: 0, distance: 0 });
    setGameOver(false);
    setStarted(true);
  }, []);

  useSpaceStart(restart, !started);

  // Save score on game over
  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      onGameOver(score, Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [gameOver, score, onGameOver]);

  useEffect(() => {
    if (!started || gameOver) return;
    if (!stateRef.current) stateRef.current = init();
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    const s = stateRef.current;

    const kd = (e: KeyboardEvent) => { keysRef.current.add(e.key); if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault(); };
    const ku = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);

    let raf: number, tick = 0;

    const addParticles = (x: number, y: number, color: string, n: number, spread = 5) => {
      for (let i = 0; i < n; i++) s.particles.push({ x, y, vx: (Math.random() - 0.5) * spread, vy: -Math.random() * 4 - 1, life: 15 + Math.random() * 10, color, size: 2 + Math.random() * 3 });
    };

    const loop = () => {
      tick++;
      const keys = keysRef.current;
      const sm = difficulty.speedMultiplier;

      if (!s.gameOver) {
        // ─── INPUT ───
        if (keys.has("ArrowLeft") || keys.has("a")) { s.vx = -3.5 * Math.min(sm, 1.3); s.facing = -1; }
        else if (keys.has("ArrowRight") || keys.has("d")) { s.vx = 3.5 * Math.min(sm, 1.3); s.facing = 1; }
        else s.vx *= 0.7;
        if ((keys.has("ArrowUp") || keys.has("w") || keys.has(" ")) && s.onGround) { s.vy = -9; s.onGround = false; }
        if (keys.has("z") || keys.has("x") || keys.has("Z") || keys.has("X")) { if (s.attacking <= 0) { s.attacking = 15; playMove(); } }

        s.vy += GRAVITY;
        const prevX = s.px;
        s.px += s.vx; s.py += s.vy;
        s.distance += Math.abs(s.px - prevX);
        s.onGround = false;

        // Ground
        if (s.py >= GROUND_Y - 24) { s.py = GROUND_Y - 24; s.vy = 0; s.onGround = true; }

        // Platforms
        s.platforms.forEach((p: Platform) => {
          if (s.vy > 0 && s.px + 12 > p.x && s.px - 12 < p.x + p.w && s.py + 24 >= p.y && s.py + 24 <= p.y + 10) {
            s.py = p.y - 24; s.vy = 0; s.onGround = true;
          }
        });

        // Coins (with magnetism)
        s.coins.forEach((coin: Coin) => {
          if (coin.taken) return;
          const dx = s.px - coin.x, dy = s.py - coin.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          // Magnetism: drift toward player within 60px
          if (dist < 60 && dist > 12) {
            coin.x += dx / dist * 2;
            coin.y += dy / dist * 2;
          }
          if (dist < 16) {
            coin.taken = true; s.score += 10;
            addParticles(coin.x, coin.y, "#ffd600", 6);
            playCapture();
          }
        });

        // Attack
        if (s.attacking > 0) {
          s.attacking--;
          const ax = s.px + s.facing * 28, ay = s.py;
          s.enemies.forEach((e: Enemy) => {
            if (e.hp > 0 && Math.abs(e.x - ax) < 24 && Math.abs(e.y - ay) < 24 && s.attacking === 10) {
              e.hp--; e.hit = 8;
              playHit();
              triggerShake("light");
              addParticles(e.x, e.y, "#ff5722", 8);
              if (e.hp <= 0) {
                const pts = e.type === "dragon" ? 200 : 50;
                s.combo++;
                if (s.combo > s.maxCombo) s.maxCombo = s.combo;
                const comboMult = Math.min(s.combo, 10);
                s.score += pts * comboMult;
                s.xp += e.type === "dragon" ? 30 : 10;
                playScore();
                triggerShake(e.type === "dragon" ? "heavy" : "light");

                // Dragon kill: confetti + victory
                if (e.type === "dragon") {
                  playVictory();
                  fireConfetti();
                }

                addParticles(e.x, e.y, e.type === "dragon" ? "#ff9100" : "#bbb", 20, 8);

                // Level up check
                if (s.xp >= s.level * 25) {
                  s.xp = 0; s.level++;
                  s.maxHp += 2; s.hp = s.maxHp;
                  s.levelUpFlash = 30;
                  addParticles(s.px, s.py, "#ffd600", 15, 6);
                  addParticles(s.px, s.py, "#4fc3f7", 10, 4);
                }
              }
            }
          });
        }

        // Enemy AI
        s.enemies.forEach((e: Enemy) => {
          if (e.hp <= 0) return;
          if (e.hit > 0) e.hit--;

          // Dragon boss intro shake
          if (e.type === "dragon" && !e.introduced && Math.abs(e.x - s.px) < 300) {
            e.introduced = true;
            triggerShake("medium");
          }

          if (e.type === "bat") {
            e.y += Math.sin(tick * 0.05 + e.x) * 1.5;
            if (Math.abs(e.x - s.px) < 300) e.x += Math.sign(s.px - e.x) * 1.2 * sm;
          } else if (e.type === "dragon") {
            e.x += e.dir * 1.5 * sm;
            if (tick % 60 === 0) e.dir *= -1;
          } else {
            e.x += e.dir * 0.8 * sm;
            if (Math.random() < 0.01) e.dir *= -1;
          }

          // Contact damage
          if (s.invuln <= 0 && Math.abs(e.x - s.px) < 18 && Math.abs(e.y - s.py) < 20) {
            const dmg = e.type === "dragon" ? 3 : 1;
            s.hp -= dmg;
            s.invuln = 40;
            s.vy = -4;
            s.combo = 0; // reset combo on hit
            s.hitFlash = 6;
            playHit();
            triggerShake("medium");
            addParticles(s.px, s.py, "#ef5350", 8);
            if (s.hp <= 0) {
              s.gameOver = true;
              setScore(s.score);
              setGameOver(true);
              playGameOver();
              triggerShake("heavy");
              addParticles(s.px, s.py, "#ff5722", 20, 8);
              addParticles(s.px, s.py, "#ffd600", 10, 5);
            }
          }

          // Dragon fire breath damage
          if (e.type === "dragon" && tick % 120 < 30 && Math.abs(e.x - s.px) < 200 && s.invuln <= 0) {
            const fireX = e.x + e.dir * 24;
            const fireEndX = fireX + e.dir * 40;
            const fireMinX = Math.min(fireX, fireEndX);
            const fireMaxX = Math.max(fireX, fireEndX);
            if (s.px >= fireMinX && s.px <= fireMaxX && Math.abs(s.py - e.y) < 12) {
              s.hp -= 2;
              s.invuln = 30;
              s.hitFlash = 6;
              s.combo = 0;
              playHit();
              triggerShake("medium");
              if (s.hp <= 0) {
                s.gameOver = true;
                setScore(s.score);
                setGameOver(true);
                playGameOver();
                triggerShake("heavy");
                addParticles(s.px, s.py, "#ff5722", 20, 8);
              }
            }
          }
        });

        if (s.invuln > 0) s.invuln--;
        if (s.hitFlash > 0) s.hitFlash--;
        if (s.levelUpFlash > 0) s.levelUpFlash--;
        s.camX += (s.px - W / 3 - s.camX) * 0.1;

        // Update React state periodically
        if (tick % 5 === 0) {
          setScore(s.score);
          setHud({ hp: s.hp, maxHp: s.maxHp, xp: s.xp, level: s.level, combo: s.combo, distance: Math.round(s.distance / 10) });
        }
      }

      // Particles
      s.particles = s.particles.filter((p: Particle) => { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life--; return p.life > 0; });

      // ─── RENDER ───
      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1a0a2e"); sky.addColorStop(0.6, "#2d1458"); sky.addColorStop(1, "#0d0d0d");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

      // Twinkling stars (parallax)
      s.stars.forEach((star: Star) => {
        const sx = ((star.x - s.camX * star.speed) % W + W) % W;
        const twinkle = 0.4 + Math.sin(tick * 0.03 + star.x) * 0.3 * star.brightness;
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = "#fff";
        ctx.fillRect(sx, star.y, 1.5, 1.5);
      });
      ctx.globalAlpha = 1;

      // Parallax mountains
      ctx.fillStyle = "#1a0e30";
      for (let i = 0; i < 8; i++) {
        const mx = (i * 120 - s.camX * 0.15) % (W + 200) - 100;
        ctx.beginPath(); ctx.moveTo(mx, H - 60); ctx.lineTo(mx + 60, H - 140 - i * 5); ctx.lineTo(mx + 120, H - 60); ctx.fill();
      }
      ctx.fillStyle = "#110a20";
      for (let i = 0; i < 10; i++) {
        const mx = (i * 90 - s.camX * 0.3) % (W + 180) - 90;
        ctx.beginPath(); ctx.moveTo(mx, H - 40); ctx.lineTo(mx + 45, H - 100 - i * 3); ctx.lineTo(mx + 90, H - 40); ctx.fill();
      }

      ctx.save(); ctx.translate(-s.camX, 0);

      // Ground
      ctx.fillStyle = "#2d1b00"; ctx.fillRect(s.camX - 10, GROUND_Y, W + 20, H - GROUND_Y);
      ctx.fillStyle = "#3e2814"; ctx.fillRect(s.camX - 10, GROUND_Y, W + 20, 4);

      // Platforms
      s.platforms.forEach((p: Platform) => {
        if (p.x + p.w < s.camX - 50 || p.x > s.camX + W + 50) return;
        ctx.fillStyle = "#5d4037"; ctx.fillRect(p.x, p.y, p.w, 8);
        ctx.fillStyle = "#795548"; ctx.fillRect(p.x, p.y, p.w, 3);
      });

      // Coins
      s.coins.forEach((coin: Coin) => {
        if (coin.taken || coin.x < s.camX - 50 || coin.x > s.camX + W + 50) return;
        ctx.fillStyle = "#ffd600";
        ctx.beginPath(); ctx.arc(coin.x, coin.y, 6 + Math.sin(tick * 0.08) * 1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffab00"; ctx.fillRect(coin.x - 2, coin.y - 2, 4, 4);
      });

      // Enemies
      s.enemies.forEach((e: Enemy) => {
        if (e.hp <= 0 || e.x < s.camX - 100 || e.x > s.camX + W + 100) return;
        ctx.save();
        if (e.hit > 0) ctx.globalAlpha = 0.5;
        if (e.type === "skeleton") {
          ctx.fillStyle = "#d4c4a8"; ctx.fillRect(e.x - 8, e.y - 4, 16, 20);
          ctx.fillStyle = "#a89880"; ctx.fillRect(e.x - 6, e.y + 16, 5, 8); ctx.fillRect(e.x + 1, e.y + 16, 5, 8);
          ctx.fillStyle = "#111"; ctx.fillRect(e.x - 5, e.y, 3, 4); ctx.fillRect(e.x + 2, e.y, 3, 4);
        } else if (e.type === "bat") {
          ctx.fillStyle = "#9c27b0";
          const wing = Math.sin(tick * 0.2) * 8;
          ctx.fillRect(e.x - 14 - wing, e.y + 2, 10, 4);
          ctx.fillRect(e.x + 4 + wing, e.y + 2, 10, 4);
          ctx.fillRect(e.x - 6, e.y - 4, 12, 12);
          ctx.fillStyle = "#f44"; ctx.fillRect(e.x - 3, e.y, 2, 2); ctx.fillRect(e.x + 1, e.y, 2, 2);
        } else {
          // Dragon
          ctx.fillStyle = "#d32f2f"; ctx.fillRect(e.x - 20, e.y - 16, 40, 32);
          ctx.fillStyle = "#ff5722"; ctx.fillRect(e.x - 14, e.y - 8, 28, 20);
          ctx.fillStyle = "#ffd600"; ctx.fillRect(e.x - 10, e.y - 12, 4, 4); ctx.fillRect(e.x + 6, e.y - 12, 4, 4);
          const wingY = Math.sin(tick * 0.06) * 6;
          ctx.fillStyle = "#b71c1c";
          ctx.fillRect(e.x - 30, e.y - 10 + wingY, 14, 8);
          ctx.fillRect(e.x + 16, e.y - 10 - wingY, 14, 8);
          // Fire breath
          if (tick % 120 < 30 && Math.abs(e.x - s.px) < 200) {
            ctx.fillStyle = `rgba(255,${100 + Math.random() * 100},0,0.7)`;
            ctx.fillRect(e.x + e.dir * 24, e.y - 4, e.dir * 40, 8);
          }
        }
        // HP bar
        ctx.fillStyle = "#333"; ctx.fillRect(e.x - 12, e.y - e.h / 2 - 8, 24, 3);
        ctx.fillStyle = "#ef5350"; ctx.fillRect(e.x - 12, e.y - e.h / 2 - 8, 24 * (e.hp / e.maxHp), 3);
        ctx.restore();
      });

      // Player
      ctx.save();
      if (s.invuln > 0 && tick % 3 === 0) ctx.globalAlpha = 0.3;
      ctx.fillStyle = "#4fc3f7"; ctx.fillRect(s.px - 8, s.py, 16, 24);
      ctx.fillStyle = "#81d4fa"; ctx.fillRect(s.px - 6, s.py - 8, 12, 10);
      ctx.fillStyle = "#fff"; ctx.fillRect(s.px + (s.facing > 0 ? 1 : -5), s.py - 5, 3, 3);
      ctx.fillStyle = "#9e9e9e"; ctx.fillRect(s.px - 7, s.py - 10, 14, 4);
      if (s.attacking > 0) {
        ctx.fillStyle = "#e0e0e0";
        const swing = Math.sin((15 - s.attacking) / 15 * Math.PI) * 20;
        ctx.save(); ctx.translate(s.px + s.facing * 10, s.py + 4);
        ctx.rotate(s.facing * (-0.5 + swing * 0.03));
        ctx.fillRect(0, -2, s.facing * 22, 3);
        ctx.fillStyle = "#ffd600"; ctx.fillRect(0, -3, 3, 5);
        ctx.restore();
      } else {
        ctx.fillStyle = "#e0e0e0"; ctx.fillRect(s.px + s.facing * 8, s.py + 6, s.facing * 14, 2);
      }
      ctx.restore();

      // Particles
      s.particles.forEach((p: Particle) => {
        ctx.globalAlpha = Math.min(1, p.life / 15);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      });
      ctx.globalAlpha = 1;

      ctx.restore();

      // Hit flash overlay
      if (s.hitFlash > 0) {
        ctx.fillStyle = `rgba(255,0,0,${0.2 * (s.hitFlash / 6)})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Level up flash overlay
      if (s.levelUpFlash > 0) {
        ctx.fillStyle = `rgba(255,215,0,${0.15 * (s.levelUpFlash / 30)})`;
        ctx.fillRect(0, 0, W, H);
        if (s.levelUpFlash > 15) {
          ctx.font = "bold 20px monospace";
          ctx.fillStyle = `rgba(255,215,0,${s.levelUpFlash / 30})`;
          ctx.textAlign = "center";
          ctx.fillText("LEVEL UP!", W / 2, H / 2 - 20);
          ctx.textAlign = "start";
        }
      }

      // Combo display on canvas
      if (s.combo >= 2 && !s.gameOver) {
        ctx.font = "bold 14px monospace";
        ctx.fillStyle = s.combo >= 5 ? "#ff5722" : "#ffd600";
        ctx.textAlign = "center";
        ctx.fillText(`x${s.combo} COMBO`, W / 2, 50);
        ctx.textAlign = "start";
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver, onGameOver, init, difficulty, triggerShake]);

  // ─── START SCREEN ───
  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🐉</p>
        <p className="font-display text-4xl text-foreground">DRAGON'S KEEP</p>
        <p className="text-sm text-muted-foreground">Arrow keys to move · UP to jump · Z/X to attack!</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 glow-cyan">
          START QUEST
        </button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Enemies scale as you score · Slay dragons for bonus confetti!</p>
        <p className="text-[10px] text-muted-foreground/50">or press SPACE</p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col h-full w-full gap-2 ${shakeClass}`}>
      {/* HUD Bar */}
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-3 py-1.5 text-xs flex-shrink-0 gap-2 flex-wrap">
        <span className="font-display text-destructive">♥ {hud.hp}/{hud.maxHp}</span>
        <span className="font-display text-neon-yellow">XP {hud.xp}/{hud.level * 25} · LV{hud.level}</span>
        <DifficultyBadge difficulty={difficulty} />
        {hud.combo >= 2 && <span className="font-display text-secondary animate-pulse">x{hud.combo}</span>}
        <span className="font-display text-primary">🏆 {score}</span>
      </div>

      {/* Canvas Container */}
      <div ref={boardContainerRef} className="flex-1 min-h-0 flex items-center justify-center overflow-hidden max-h-[70vh] game-canvas" onContextMenu={e => e.preventDefault()}>
        <div className="relative rounded-xl border border-primary/30 overflow-hidden" style={{ width: W, height: H, transform: `scale(${boardScale})`, transformOrigin: "center center" }}>
          <canvas ref={canvasRef} width={W} height={H} className="block bg-black" />
          {started && !gameOver && <ControlHint controls="← → move · ↑ jump · Z attack" />}
        </div>
      </div>

      {/* On-Screen Controls */}
      {!gameOver && (
        <div className="flex items-center justify-between px-4 py-2 flex-shrink-0">
          {/* Left: D-pad */}
          <div className="flex gap-2">
            <button
              className="touch-none w-12 h-12 md:w-14 md:h-14 rounded-full bg-muted/60 border border-primary/30 flex items-center justify-center active:bg-primary/30"
              onPointerDown={() => keysRef.current.add("ArrowLeft")}
              onPointerUp={() => keysRef.current.delete("ArrowLeft")}
              onPointerLeave={() => keysRef.current.delete("ArrowLeft")}
            ><ChevronLeft className="w-5 h-5 text-foreground" /></button>
            <button
              className="touch-none w-12 h-12 md:w-14 md:h-14 rounded-full bg-muted/60 border border-primary/30 flex items-center justify-center active:bg-primary/30"
              onPointerDown={() => keysRef.current.add("ArrowRight")}
              onPointerUp={() => keysRef.current.delete("ArrowRight")}
              onPointerLeave={() => keysRef.current.delete("ArrowRight")}
            ><ChevronRight className="w-5 h-5 text-foreground" /></button>
          </div>
          {/* Right: Jump + Attack */}
          <div className="flex gap-2">
            <button
              className="touch-none w-12 h-12 md:w-14 md:h-14 rounded-full bg-muted/60 border border-accent/30 flex items-center justify-center active:bg-accent/30"
              onPointerDown={() => keysRef.current.add("ArrowUp")}
              onPointerUp={() => keysRef.current.delete("ArrowUp")}
              onPointerLeave={() => keysRef.current.delete("ArrowUp")}
            ><ChevronUp className="w-5 h-5 text-foreground" /></button>
            <button
              className="touch-none w-12 h-12 md:w-14 md:h-14 rounded-full bg-destructive/60 border border-destructive/30 flex items-center justify-center active:bg-destructive/40"
              onPointerDown={() => keysRef.current.add("z")}
              onPointerUp={() => keysRef.current.delete("z")}
              onPointerLeave={() => keysRef.current.delete("z")}
            ><Sword className="w-4 h-4 text-foreground" /></button>
          </div>
        </div>
      )}

      {/* Game Over */}
      {gameOver && (
        <GameOverScreen
          gameId="dragons-keep"
          score={score}
          onRestart={restart}
          statLine={`LV${hud.level} · ${hud.distance}m · x${hud.combo} max combo`}
          durationSeconds={Math.round((Date.now() - startRef.current) / 1000)}
        />
      )}
    </div>
  );
}
