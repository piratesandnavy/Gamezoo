import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playShoot, playCapture, playGameOver, playLevelUp } from "@/lib/game-sounds";
import { useScreenShake } from "@/hooks/use-screen-shake";
import { useIsMobile } from "@/hooks/use-mobile";

/* ─── CONSTANTS ────────────────────── */
const W = 360, H = 520, PW = 28, PH = 20, MAX_WAVE = 10;
const ALIEN_SIZE = 22, BOSS_SIZE = 44, BULLET_W = 3, BULLET_H = 10;
type PowerUpType = "rapid" | "shield" | "spread";
interface Vec { x: number; y: number; }
interface Alien extends Vec { alive: boolean; hp: number; type: "normal" | "armored" | "fast" | "bomber"; vx: number; vy: number; swoopPhase: number; }
interface Bullet extends Vec { friendly: boolean; }
interface PowerUp extends Vec { type: PowerUpType; life: number; }
interface Boss extends Vec { hp: number; maxHp: number; alive: boolean; vx: number; phase: number; }
interface Particle extends Vec { vx: number; vy: number; life: number; color: string; size: number; }

const ALIEN_COLORS: Record<string, string> = { normal: "#8b5cf6", armored: "#64748b", fast: "#f59e0b", bomber: "#ef4444" };

export default function GalaxySwarmUltraGame({ gameId, onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const isMobile = useIsMobile();
  const { shakeClass, triggerShake } = useScreenShake();

  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [won, setWon] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const difficulty = useDifficulty(0, baseDifficulty);

  // All game state in refs for 60fps loop
  const state = useRef({
    px: W / 2, score: 0, wave: 1, lives: 3, combo: 0, comboTimer: 0,
    aliens: [] as Alien[], bullets: [] as Bullet[], powerUps: [] as PowerUp[],
    particles: [] as Particle[], boss: null as Boss | null,
    dir: 1, shootCd: 0, waveTransition: 0, waveText: "",
    shield: 0, rapid: 0, spread: 0,
    keys: new Set<string>(), gameOver: false, won: false,
    diffIndex: 0, speedMul: 1, enemyMul: 1,
  });

  const hud = useRef({ score: 0, wave: 1, lives: 3, combo: 0, shield: 0, bossHp: 0, bossMaxHp: 1 });

  // Force HUD re-renders
  const [hudTick, setHudTick] = useState(0);

  const spawnAlienRow = (wave: number, row: number, s: typeof state.current) => {
    const types: Alien["type"][] = ["normal"];
    if (wave >= 3) types.push("fast");
    if (wave >= 5) types.push("armored");
    if (wave >= 7) types.push("bomber");
    for (let c = 0; c < 7; c++) {
      const type = types[Math.floor(Math.random() * types.length)];
      s.aliens.push({
        x: 40 + c * 42, y: 30 + row * 34, alive: true,
        hp: type === "armored" ? 3 : type === "bomber" ? 2 : 1,
        type, vx: 0, vy: 0, swoopPhase: 0,
      });
    }
  };

  const spawnWave = (wave: number, s: typeof state.current) => {
    s.aliens = [];
    const rows = Math.min(2 + Math.floor(wave * s.enemyMul / 2), 5);
    for (let r = 0; r < rows; r++) spawnAlienRow(wave, r, s);
    s.waveTransition = 90;
    s.waveText = wave > MAX_WAVE ? "👑 BOSS INCOMING" : `WAVE ${wave}`;
    playLevelUp();
  };

  const spawnBoss = (s: typeof state.current) => {
    s.boss = { x: W / 2, y: 60, hp: 30 + s.diffIndex * 10, maxHp: 30 + s.diffIndex * 10, alive: true, vx: 2, phase: 0 };
    s.aliens = [];
    s.waveTransition = 90;
    s.waveText = "👑 DEFEAT THE BOSS!";
  };

  const addParticles = (x: number, y: number, count: number, color: string, s: typeof state.current) => {
    for (let i = 0; i < count; i++) {
      s.particles.push({
        x, y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6,
        life: 20 + Math.random() * 20, color, size: 2 + Math.random() * 3,
      });
    }
  };

  const restart = useCallback(() => {
    const s = state.current;
    s.px = W / 2; s.score = 0; s.wave = 1; s.lives = 3; s.combo = 0; s.comboTimer = 0;
    s.aliens = []; s.bullets = []; s.powerUps = []; s.particles = [];
    s.boss = null; s.dir = 1; s.shootCd = 0; s.waveTransition = 0;
    s.shield = 0; s.rapid = 0; s.spread = 0;
    s.gameOver = false; s.won = false;
    s.diffIndex = difficulty.index; s.speedMul = difficulty.speedMultiplier; s.enemyMul = difficulty.enemyMultiplier;
    spawnWave(1, s);
    savedRef.current = false; startRef.current = Date.now();
    setGameOver(false); setWon(false); setStarted(true);
  }, [difficulty]);

  // Input handling
  useEffect(() => {
    if (!started || gameOver) return;
    const s = state.current;
    const kd = (e: KeyboardEvent) => { s.keys.add(e.key); if (e.key === " ") e.preventDefault(); };
    const ku = (e: KeyboardEvent) => { s.keys.delete(e.key); };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    return () => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver]);

  // Touch
  useEffect(() => {
    if (!started || gameOver || !isMobile) return;
    const el = canvasRef.current;
    if (!el) return;
    let touchX: number | null = null;
    const onStart = (e: TouchEvent) => { touchX = e.touches[0].clientX; };
    const onMove = (e: TouchEvent) => {
      if (touchX === null) return;
      const s = state.current;
      const dx = e.touches[0].clientX - touchX;
      if (Math.abs(dx) > 8) {
        s.px = Math.max(PW / 2, Math.min(W - PW / 2, s.px + dx * 0.4));
        touchX = e.touches[0].clientX;
      }
    };
    const onEnd = () => { touchX = null; };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd);
    return () => { el.removeEventListener("touchstart", onStart); el.removeEventListener("touchmove", onMove); el.removeEventListener("touchend", onEnd); };
  }, [started, gameOver, isMobile]);

  // Main game loop — 60fps canvas
  useEffect(() => {
    if (!started || gameOver) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    let raf: number;
    let frame = 0;

    const loop = () => {
      const s = state.current;
      if (s.gameOver) { raf = 0; return; }
      frame++;

      // ── INPUT ──
      const speed = 5;
      if (s.keys.has("ArrowLeft")) s.px = Math.max(PW / 2, s.px - speed);
      if (s.keys.has("ArrowRight")) s.px = Math.min(W - PW / 2, s.px + speed);
      if (s.keys.has(" ") && s.shootCd <= 0) {
        const cd = s.rapid > 0 ? 5 : 12;
        s.shootCd = cd;
        playShoot();
        if (s.spread > 0) {
          s.bullets.push({ x: s.px - 8, y: H - 30, friendly: true });
          s.bullets.push({ x: s.px, y: H - 30, friendly: true });
          s.bullets.push({ x: s.px + 8, y: H - 30, friendly: true });
        } else {
          s.bullets.push({ x: s.px, y: H - 30, friendly: true });
        }
      }
      if (s.shootCd > 0) s.shootCd--;

      // ── WAVE TRANSITION ──
      if (s.waveTransition > 0) { s.waveTransition--; }

      // ── POWER-UP TIMERS ──
      if (s.shield > 0) s.shield--;
      if (s.rapid > 0) s.rapid--;
      if (s.spread > 0) s.spread--;

      // ── COMBO ──
      if (s.comboTimer > 0) { s.comboTimer--; } else { s.combo = 0; }

      // ── BOSS LOGIC ──
      if (s.boss && s.boss.alive) {
        const b = s.boss;
        b.x += b.vx;
        if (b.x > W - BOSS_SIZE) { b.vx = -Math.abs(b.vx); }
        if (b.x < BOSS_SIZE) { b.vx = Math.abs(b.vx); }
        b.phase++;
        // Boss shoots
        if (b.phase % 30 === 0) {
          s.bullets.push({ x: b.x - 10, y: b.y + BOSS_SIZE / 2, friendly: false });
          s.bullets.push({ x: b.x + 10, y: b.y + BOSS_SIZE / 2, friendly: false });
        }
        if (b.phase % 90 === 0 && b.hp < b.maxHp * 0.5) {
          s.bullets.push({ x: b.x, y: b.y + BOSS_SIZE / 2, friendly: false });
        }
      }

      // ── ALIEN LOGIC ──
      if (!s.boss) {
        const alive = s.aliens.filter(a => a.alive);
        if (alive.length === 0 && s.waveTransition <= 0) {
          s.wave++;
          if (s.wave > MAX_WAVE) {
            spawnBoss(s);
          } else {
            spawnWave(s.wave, s);
          }
        }
        // Move aliens
        const rightMost = Math.max(0, ...alive.map(a => a.x));
        const leftMost = Math.min(W, ...alive.map(a => a.x));
        if (rightMost > W - 30) s.dir = -1;
        if (leftMost < 30) s.dir = 1;
        const moveSpeed = 0.5 + s.wave * 0.15 * s.speedMul;
        s.aliens.forEach(a => {
          if (!a.alive) return;
          if (a.swoopPhase > 0) {
            a.y += 3;
            a.swoopPhase--;
            if (a.y > H + 20) { a.y = -20; a.swoopPhase = 0; }
          } else {
            a.x += s.dir * moveSpeed * (a.type === "fast" ? 1.8 : 1);
          }
        });
        // Swooping
        if (Math.random() < 0.005 + s.diffIndex * 0.003) {
          const cand = alive.filter(a => a.swoopPhase === 0);
          if (cand.length) cand[Math.floor(Math.random() * cand.length)].swoopPhase = 60;
        }
        // Alien shooting (bombers)
        s.aliens.forEach(a => {
          if (!a.alive || a.type !== "bomber") return;
          if (Math.random() < 0.008 + s.diffIndex * 0.003) {
            s.bullets.push({ x: a.x, y: a.y + ALIEN_SIZE, friendly: false });
          }
        });
      }

      // ── BULLETS ──
      s.bullets = s.bullets.filter(b => {
        if (b.friendly) { b.y -= 7; return b.y > -10; }
        else { b.y += 4; return b.y < H + 10; }
      });

      // ── COLLISIONS: player bullets vs aliens ──
      s.bullets = s.bullets.filter(b => {
        if (!b.friendly) return true;
        // vs aliens
        for (const a of s.aliens) {
          if (!a.alive) continue;
          if (Math.abs(b.x - a.x) < ALIEN_SIZE / 2 + 4 && Math.abs(b.y - a.y) < ALIEN_SIZE / 2 + 4) {
            a.hp--;
            if (a.hp <= 0) {
              a.alive = false;
              s.combo++;
              s.comboTimer = 90;
              const mult = Math.min(s.combo, 10);
              s.score += 50 * mult;
              playCapture();
              addParticles(a.x, a.y, 8, ALIEN_COLORS[a.type] || "#8b5cf6", s);
              triggerShake("light");
              // Power-up drop
              if (Math.random() < 0.12) {
                const types: PowerUpType[] = ["rapid", "shield", "spread"];
                s.powerUps.push({ x: a.x, y: a.y, type: types[Math.floor(Math.random() * 3)], life: 300 });
              }
            }
            return false;
          }
        }
        // vs boss
        if (s.boss && s.boss.alive) {
          if (Math.abs(b.x - s.boss.x) < BOSS_SIZE / 2 + 4 && Math.abs(b.y - s.boss.y) < BOSS_SIZE / 2 + 4) {
            s.boss.hp--;
            s.score += 100;
            s.combo++;
            s.comboTimer = 90;
            playCapture();
            addParticles(s.boss.x, s.boss.y, 4, "#f59e0b", s);
            triggerShake("light");
            if (s.boss.hp <= 0) {
              s.boss.alive = false;
              s.score += 5000;
              s.won = true;
              s.gameOver = true;
              addParticles(s.boss.x, s.boss.y, 40, "#facc15", s);
              triggerShake("heavy");
              playLevelUp();
              setWon(true);
              setGameOver(true);
            }
            return false;
          }
        }
        return true;
      });

      // ── COLLISIONS: enemy bullets vs player ──
      s.bullets = s.bullets.filter(b => {
        if (b.friendly) return true;
        if (Math.abs(b.x - s.px) < PW / 2 + 4 && Math.abs(b.y - (H - 20)) < PH / 2 + 4) {
          if (s.shield > 0) { s.shield = 0; addParticles(s.px, H - 20, 6, "#3b82f6", s); return false; }
          s.lives--;
          triggerShake("medium");
          addParticles(s.px, H - 20, 12, "#ef4444", s);
          if (s.lives <= 0) { s.gameOver = true; playGameOver(); setGameOver(true); }
          return false;
        }
        return true;
      });

      // ── POWER-UPS ──
      s.powerUps = s.powerUps.filter(p => {
        p.y += 1.2;
        p.life--;
        if (p.life <= 0 || p.y > H) return false;
        if (Math.abs(p.x - s.px) < 20 && Math.abs(p.y - (H - 20)) < 20) {
          if (p.type === "rapid") s.rapid = 300;
          if (p.type === "shield") s.shield = 300;
          if (p.type === "spread") s.spread = 300;
          return false;
        }
        return true;
      });

      // ── PARTICLES ──
      s.particles = s.particles.filter(p => { p.x += p.vx; p.y += p.vy; p.life--; return p.life > 0; });

      // ── UPDATE HUD ──
      if (frame % 6 === 0) {
        hud.current = { score: s.score, wave: s.wave, lives: s.lives, combo: s.combo, shield: s.shield, bossHp: s.boss?.hp ?? 0, bossMaxHp: s.boss?.maxHp ?? 1 };
        setHudTick(t => t + 1);
      }

      // ── DRAW ──
      ctx.fillStyle = "#0a0a1a";
      ctx.fillRect(0, 0, W, H);

      // Stars
      ctx.fillStyle = "#ffffff15";
      for (let i = 0; i < 40; i++) {
        const sx = (i * 97 + frame * 0.3) % W;
        const sy = (i * 53 + frame * 0.5) % H;
        ctx.fillRect(sx, sy, 1, 1);
      }

      // Power-ups
      const PU_EMOJI: Record<PowerUpType, string> = { rapid: "⚡", shield: "🛡️", spread: "🔱" };
      s.powerUps.forEach(p => {
        ctx.font = "16px serif";
        ctx.textAlign = "center";
        ctx.fillText(PU_EMOJI[p.type], p.x, p.y + 6);
      });

      // Aliens
      s.aliens.forEach(a => {
        if (!a.alive) return;
        ctx.fillStyle = ALIEN_COLORS[a.type];
        ctx.beginPath();
        ctx.arc(a.x, a.y, ALIEN_SIZE / 2, 0, Math.PI * 2);
        ctx.fill();
        // Eyes
        ctx.fillStyle = "#fff";
        ctx.fillRect(a.x - 5, a.y - 3, 3, 3);
        ctx.fillRect(a.x + 2, a.y - 3, 3, 3);
        // Armored indicator
        if (a.type === "armored" && a.hp > 1) {
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(a.x, a.y, ALIEN_SIZE / 2 + 2, 0, Math.PI * 2); ctx.stroke();
        }
      });

      // Boss
      if (s.boss && s.boss.alive) {
        const b = s.boss;
        ctx.fillStyle = "#dc2626";
        ctx.beginPath(); ctx.arc(b.x, b.y, BOSS_SIZE / 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fbbf24";
        ctx.font = "bold 20px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("👑", b.x, b.y + 7);
        // HP bar
        ctx.fillStyle = "#333"; ctx.fillRect(b.x - 30, b.y - BOSS_SIZE / 2 - 8, 60, 5);
        ctx.fillStyle = "#ef4444"; ctx.fillRect(b.x - 30, b.y - BOSS_SIZE / 2 - 8, 60 * (b.hp / b.maxHp), 5);
      }

      // Bullets
      s.bullets.forEach(b => {
        ctx.fillStyle = b.friendly ? "#facc15" : "#ef4444";
        ctx.fillRect(b.x - BULLET_W / 2, b.y - BULLET_H / 2, BULLET_W, BULLET_H);
      });

      // Player
      ctx.fillStyle = s.shield > 0 ? "#3b82f6" : "#22d3ee";
      ctx.beginPath();
      ctx.moveTo(s.px, H - 30);
      ctx.lineTo(s.px - PW / 2, H - 10);
      ctx.lineTo(s.px + PW / 2, H - 10);
      ctx.closePath();
      ctx.fill();
      if (s.shield > 0) {
        ctx.strokeStyle = "#60a5fa80";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s.px, H - 20, 18, 0, Math.PI * 2); ctx.stroke();
      }

      // Particles
      s.particles.forEach(p => {
        ctx.globalAlpha = p.life / 40;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      });
      ctx.globalAlpha = 1;

      // Combo display
      if (s.combo >= 3) {
        ctx.fillStyle = "#facc15";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${s.combo}x COMBO!`, W / 2, H / 2);
      }

      // Wave transition
      if (s.waveTransition > 0) {
        ctx.fillStyle = `rgba(250,204,21,${Math.min(1, s.waveTransition / 30)})`;
        ctx.font = "bold 22px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(s.waveText, W / 2, H / 2 - 30);
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => { if (raf) cancelAnimationFrame(raf); };
  }, [started, gameOver, triggerShake]);

  // Save score
  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      onGameOver(state.current.score, Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [gameOver, onGameOver]);

  if (!started) return (
    <div className="text-center space-y-4 py-8">
      <p className="text-[11rem] leading-none animate-float">🛸</p>
      <p className="font-display text-4xl text-foreground">GALAXY SWARM ULTRA</p>
      <p className="text-sm text-muted-foreground">
        Survive 10 waves, defeat the boss. Power-ups, combos & explosions!
      </p>
      <p className="text-xs text-muted-foreground/70">
        {isMobile ? "Swipe to move • Tap FIRE to shoot" : "Arrows to move • Hold Space to shoot"}
      </p>
      <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
      <button onClick={restart} className="rounded-lg bg-accent px-6 py-2 font-display text-sm text-accent-foreground tracking-wider hover:bg-accent/90">
        LAUNCH!
      </button>
    </div>
  );

  const h = hud.current;
  return (
    <div className={`flex flex-col h-full w-full gap-2 ${shakeClass}`}>
      {/* HUD */}
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-accent">
          {h.wave > MAX_WAVE ? "👑 BOSS" : `WAVE ${h.wave}/${MAX_WAVE}`}
        </span>
        <span className="text-xs">{"❤️".repeat(Math.max(0, h.lives))}</span>
        {h.combo >= 3 && <span className="text-neon-yellow text-xs font-display">{h.combo}x</span>}
        {h.shield > 0 && <span className="text-xs">🛡️</span>}
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {h.score}</span>
      </div>

      {h.bossHp > 0 && (
        <div className="w-full h-2 bg-muted rounded overflow-hidden">
          <div className="h-full bg-destructive transition-all" style={{ width: `${(h.bossHp / h.bossMaxHp) * 100}%` }} />
        </div>
      )}

      {/* Canvas */}
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="rounded-lg border border-border/30 touch-none max-h-full"
          style={{ imageRendering: "pixelated", aspectRatio: `${W}/${H}` }}
        />
      </div>

      {/* Mobile controls */}
      <div className="flex gap-2 justify-center flex-shrink-0">
        <button
          onTouchStart={() => { state.current.keys.add("ArrowLeft"); }}
          onTouchEnd={() => { state.current.keys.delete("ArrowLeft"); }}
          onMouseDown={() => { state.current.keys.add("ArrowLeft"); }}
          onMouseUp={() => { state.current.keys.delete("ArrowLeft"); }}
          className="rounded bg-muted p-4 font-bold text-xl select-none"
        >←</button>
        <button
          onTouchStart={() => { state.current.keys.add(" "); }}
          onTouchEnd={() => { state.current.keys.delete(" "); }}
          onMouseDown={() => { state.current.keys.add(" "); }}
          onMouseUp={() => { state.current.keys.delete(" "); }}
          className="rounded bg-primary p-4 text-primary-foreground font-display text-sm select-none"
        >FIRE</button>
        <button
          onTouchStart={() => { state.current.keys.add("ArrowRight"); }}
          onTouchEnd={() => { state.current.keys.delete("ArrowRight"); }}
          onMouseDown={() => { state.current.keys.add("ArrowRight"); }}
          onMouseUp={() => { state.current.keys.delete("ArrowRight"); }}
          className="rounded bg-muted p-4 font-bold text-xl select-none"
        >→</button>
      </div>

      {gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-3">
          {won ? (
            <>
              <p className="font-display text-xl text-neon-yellow">🎉 GALAXY LIBERATED!</p>
              <p className="text-muted-foreground">You conquered the alien horde!</p>
            </>
          ) : (
            <p className="font-display text-xl text-destructive">SWARM OVERWHELMED</p>
          )}
          <p className="text-muted-foreground">
            Score: <span className="text-neon-yellow font-display">{state.current.score}</span>
          </p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">
            TRY AGAIN
          </button>
        </motion.div>
      )}
    </div>
  );
}
