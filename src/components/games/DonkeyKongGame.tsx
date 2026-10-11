import { useState, useEffect, useRef, useCallback } from "react";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import GameOverScreen from "@/components/games/GameOverScreen";
import { playJump, playHit, playVictory, playGameOver } from "@/lib/game-sounds";

// Logical canvas size
const W = 360;
const H = 432;
const GIRDER_T = 8;
const BARREL_R = 9;
const PLAYER_W = 14;
const PLAYER_H = 20;
const GRAVITY = 950;
const JUMP_V = -290;
const WALK = 95;
const CLIMB = 70;

// Authored stage: floors (surface y, x span) and ladders linking floors
const FLOORS = [
  { y: 410, x1: 0, x2: 360 },
  { y: 320, x1: 0, x2: 330 },
  { y: 230, x1: 30, x2: 360 },
  { y: 140, x1: 0, x2: 330 },
  { y: 62, x1: 120, x2: 240 }, // goal
];
// Barrel roll direction per floor (barrels start on floor 3)
const ROLL_DIR = [-1, 1, -1, 1, 0];
const LADDERS = [
  { x: 290, from: 0, to: 1 },
  { x: 70, from: 1, to: 2 },
  { x: 290, from: 2, to: 3 },
  { x: 150, from: 3, to: 4 },
];

interface Barrel { x: number; y: number; vy: number; floor: number; falling: boolean; id: number; scored: boolean; }
interface Player { x: number; y: number; vy: number; floor: number; air: boolean; ladder: number; face: number; }

const freshPlayer = (): Player => ({ x: 24, y: FLOORS[0].y, vy: 0, floor: 0, air: false, ladder: -1, face: 1 });

export default function DonkeyKongGame({ gameId, onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);

  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [round, setRound] = useState(1);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const difficulty = useDifficulty(score, baseDifficulty);

  const keys = useRef(new Set<string>());
  const jumpQueued = useRef(false);
  const player = useRef<Player>(freshPlayer());
  const barrels = useRef<Barrel[]>([]);
  const sim = useRef({ score: 0, lives: 3, round: 1, spawnT: 1, nextId: 0, invuln: 0, bestFloor: 0, flash: 0, popups: [] as { x: number; y: number; t: number; txt: string }[] });
  const speedRef = useRef(1);
  speedRef.current = difficulty.speedMultiplier;

  // Keyboard (only while playing)
  useEffect(() => {
    if (!started || gameOver) return;
    const map: Record<string, string> = { ArrowLeft: "L", a: "L", ArrowRight: "R", d: "R", ArrowUp: "U", w: "U", ArrowDown: "D", s: "D" };
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === " ") { jumpQueued.current = true; e.preventDefault(); return; }
      const k = map[e.key];
      if (k) { keys.current.add(k); e.preventDefault(); }
    };
    const up = (e: KeyboardEvent) => { const k = map[e.key]; if (k) keys.current.delete(k); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); keys.current.clear(); };
  }, [started, gameOver]);

  const resetStage = () => {
    player.current = freshPlayer();
    barrels.current = [];
    sim.current.spawnT = 1.2;
    sim.current.bestFloor = 0;
    sim.current.invuln = 1.2;
  };

  // Simulation + render loop
  useEffect(() => {
    if (!started || gameOver) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    let tick = 0;

    const addScore = (n: number, x: number, y: number) => {
      sim.current.score += n;
      setScore(sim.current.score);
      sim.current.popups.push({ x, y, t: 0.9, txt: `+${n}` });
    };

    const step = (dt: number) => {
      const s = sim.current;
      const p = player.current;
      const k = keys.current;
      const spd = speedRef.current * (1 + (s.round - 1) * 0.12);
      s.invuln = Math.max(0, s.invuln - dt);

      // --- Player ---
      if (p.ladder >= 0) {
        const L = LADDERS[p.ladder];
        const bottom = FLOORS[L.from].y, top = FLOORS[L.to].y;
        if (k.has("U")) p.y -= CLIMB * dt;
        if (k.has("D")) p.y += CLIMB * dt;
        if (p.y <= top) { p.y = top; p.ladder = -1; p.floor = L.to; }
        else if (p.y >= bottom) { p.y = bottom; p.ladder = -1; p.floor = L.from; }
        jumpQueued.current = false;
      } else {
        let dx = 0;
        if (k.has("L")) dx -= 1;
        if (k.has("R")) dx += 1;
        if (dx) p.face = dx;
        p.x = Math.max(PLAYER_W / 2, Math.min(W - PLAYER_W / 2, p.x + dx * WALK * dt));

        if (!p.air) {
          // ladder grab
          const grab = LADDERS.findIndex((L) =>
            Math.abs(L.x - p.x) < 9 &&
            ((k.has("U") && L.from === p.floor) || (k.has("D") && L.to === p.floor)));
          if (grab >= 0) {
            p.ladder = grab; p.x = LADDERS[grab].x;
            p.y += k.has("U") ? -1 : 1;
          } else if (jumpQueued.current) {
            p.vy = JUMP_V; p.air = true; playJump();
          } else {
            const f = FLOORS[p.floor];
            if (p.x < f.x1 || p.x > f.x2) { p.air = true; p.vy = 0; }
          }
        }
        jumpQueued.current = false;

        if (p.air) {
          const prevY = p.y;
          p.vy += GRAVITY * dt;
          p.y += p.vy * dt;
          if (p.vy > 0) {
            const land = FLOORS.findIndex((f) => prevY <= f.y && p.y >= f.y && p.x >= f.x1 && p.x <= f.x2);
            if (land >= 0) { p.y = FLOORS[land].y; p.air = false; p.vy = 0; p.floor = land; }
          }
          if (p.y > H + 40) { loseLife(); return; }
        }
      }

      // Climb reward (once per new height)
      if (!p.air && p.ladder < 0 && p.floor > s.bestFloor) {
        s.bestFloor = p.floor;
        if (p.floor === FLOORS.length - 1) {
          playVictory();
          addScore(1000 + s.round * 250, p.x, p.y - 30);
          s.round += 1; setRound(s.round);
          s.flash = 0.6;
          resetStage();
          return;
        }
        addScore(150, p.x, p.y - 30);
      }

      // --- Barrels ---
      s.spawnT -= dt;
      const live = barrels.current.length;
      if (s.spawnT <= 0 && live < 3 + s.round) {
        barrels.current.push({ x: 48, y: FLOORS[3].y, vy: 0, floor: 3, falling: false, id: s.nextId++, scored: false });
        s.spawnT = Math.max(1.0, (2.6 - s.round * 0.15) / spd) * (0.75 + Math.random() * 0.5);
      }
      const rollV = 80 * spd;
      for (const b of barrels.current) {
        if (b.falling) {
          const prevY = b.y;
          b.vy += GRAVITY * dt; b.y += b.vy * dt;
          const below = b.floor - 1;
          if (below >= 0 && prevY <= FLOORS[below].y && b.y >= FLOORS[below].y && b.x >= FLOORS[below].x1 && b.x <= FLOORS[below].x2) {
            b.y = FLOORS[below].y; b.floor = below; b.falling = false; b.vy = 0;
          }
        } else {
          const f = FLOORS[b.floor];
          b.x += ROLL_DIR[b.floor] * rollV * dt;
          if (b.x < f.x1 || b.x > f.x2) {
            if (b.floor === 0) { b.y = H + 100; } else { b.falling = true; }
          }
          // occasionally drop down a ladder (classic DK trick) — telegraphed by ladder alignment
          const lad = LADDERS.find((L) => L.to === b.floor && Math.abs(L.x - b.x) < 2);
          if (lad && Math.random() < 0.25 * spd * dt * 60 / 10) { b.falling = true; b.x = lad.x; }
        }
        // jump-over scoring
        if (!b.scored && p.air && p.ladder < 0 && Math.abs(b.x - p.x) < 10 && p.y < b.y - BARREL_R * 2 && b.y - p.y < 60) {
          b.scored = true; addScore(100, p.x, p.y - 26);
        }
        // collision
        const pcx = p.x, pcy = p.y - PLAYER_H / 2;
        if (s.invuln <= 0 && Math.abs(pcx - b.x) < PLAYER_W / 2 + BARREL_R - 3 && Math.abs(pcy - (b.y - BARREL_R)) < PLAYER_H / 2 + BARREL_R - 4) {
          loseLife(); return;
        }
      }
      barrels.current = barrels.current.filter((b) => b.y < H + 50 && b.x > -30 && b.x < W + 30);
      s.popups = s.popups.filter((pp) => (pp.t -= dt) > 0);
      s.flash = Math.max(0, s.flash - dt);
    };

    const loseLife = () => {
      const s = sim.current;
      playHit();
      s.lives -= 1; setLives(s.lives);
      if (s.lives <= 0) {
        playGameOver();
        setGameOver(true);
        return;
      }
      s.flash = 0.4;
      resetStage();
    };

    const draw = () => {
      tick++;
      const s = sim.current;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#14091f"); bg.addColorStop(1, "#05030a");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,80,200,0.03)";
      for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);

      // Ladders
      for (const L of LADDERS) {
        const top = FLOORS[L.to].y, bot = FLOORS[L.from].y;
        ctx.fillStyle = "#22d3ee";
        ctx.fillRect(L.x - 8, top, 2, bot - top);
        ctx.fillRect(L.x + 6, top, 2, bot - top);
        for (let ry = top + 6; ry < bot; ry += 9) ctx.fillRect(L.x - 8, ry, 16, 2);
      }
      // Girders
      FLOORS.forEach((f, i) => {
        const goal = i === FLOORS.length - 1;
        ctx.fillStyle = goal ? "#facc15" : "#db2777";
        ctx.fillRect(f.x1, f.y, f.x2 - f.x1, GIRDER_T);
        ctx.fillStyle = goal ? "#fef08a" : "#f9a8d4";
        ctx.fillRect(f.x1, f.y, f.x2 - f.x1, 2);
        ctx.fillStyle = "#3b0a26";
        for (let x = f.x1 + 4; x < f.x2 - 4; x += 12) {
          ctx.beginPath(); ctx.moveTo(x, f.y + GIRDER_T); ctx.lineTo(x + 6, f.y + 2); ctx.lineTo(x + 12, f.y + GIRDER_T); ctx.strokeStyle = "#3b0a26"; ctx.stroke();
        }
      });
      // Ape + barrel stack (top-left)
      const ay = FLOORS[3].y;
      const bob = Math.sin(tick / 10) * 1.5;
      ctx.fillStyle = "#7c2d12"; ctx.fillRect(8, ay - 34 + bob, 30, 34);
      ctx.fillStyle = "#c2410c"; ctx.fillRect(13, ay - 28 + bob, 20, 16);
      ctx.fillStyle = "#fff"; ctx.fillRect(15, ay - 26 + bob, 5, 4); ctx.fillRect(26, ay - 26 + bob, 5, 4);
      ctx.fillStyle = "#ef4444"; ctx.fillRect(17, ay - 25 + bob, 2, 2); ctx.fillRect(28, ay - 25 + bob, 2, 2);
      // Goal friend
      const gy = FLOORS[4].y;
      ctx.fillStyle = "#f472b6"; ctx.fillRect(196, gy - 18, 12, 18);
      ctx.fillStyle = "#ffd6a5"; ctx.fillRect(198, gy - 26, 8, 8);
      if (Math.floor(tick / 20) % 2) { ctx.fillStyle = "#facc15"; ctx.font = "bold 10px monospace"; ctx.fillText("HELP!", 212, gy - 20); }

      // Barrels
      for (const b of barrels.current) {
        ctx.save(); ctx.translate(b.x, b.y - BARREL_R);
        ctx.rotate((b.x / BARREL_R) * (ROLL_DIR[b.floor] || 1));
        ctx.fillStyle = "#b45309"; ctx.beginPath(); ctx.arc(0, 0, BARREL_R, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fbbf24"; ctx.fillRect(-BARREL_R, -1, BARREL_R * 2, 2); ctx.fillRect(-1, -BARREL_R, 2, BARREL_R * 2);
        ctx.restore();
      }

      // Player
      const p = player.current;
      const blink = s.invuln > 0 && Math.floor(tick / 4) % 2 === 0;
      if (!blink) {
        const px = p.x, py = p.y;
        const moving = keys.current.has("L") || keys.current.has("R") || p.ladder >= 0;
        const frame = moving && !p.air ? Math.floor(tick / 6) % 2 : 0;
        ctx.fillStyle = "#1d4ed8"; // legs
        if (frame) { ctx.fillRect(px - 6, py - 6, 5, 6); ctx.fillRect(px + 1, py - 4, 5, 4); }
        else { ctx.fillRect(px - 6, py - 5, 5, 5); ctx.fillRect(px + 1, py - 5, 5, 5); }
        ctx.fillStyle = "#ef4444"; ctx.fillRect(px - 7, py - 14, 14, 9);
        ctx.fillStyle = "#ffd6a5"; ctx.fillRect(px - 5, py - 20, 10, 6);
        ctx.fillStyle = "#b91c1c"; ctx.fillRect(px - 6, py - 22, 12, 3);
        ctx.fillRect(p.face > 0 ? px : px - 8, py - 20, 8, 1);
        ctx.fillStyle = "#000"; ctx.fillRect(px + p.face * 2 - 1, py - 18, 2, 2);
      }

      // Popups
      ctx.font = "bold 11px monospace"; ctx.textAlign = "center";
      for (const pp of s.popups) {
        ctx.globalAlpha = Math.min(1, pp.t * 2);
        ctx.fillStyle = "#facc15"; ctx.fillText(pp.txt, pp.x, pp.y - (0.9 - pp.t) * 30);
      }
      ctx.globalAlpha = 1; ctx.textAlign = "start";
      if (s.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${s.flash * 0.4})`; ctx.fillRect(0, 0, W, H); }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      step(dt);
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [started, gameOver]);

  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      onGameOver(sim.current.score, Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [gameOver, onGameOver]);

  const restart = useCallback(() => {
    savedRef.current = false;
    startRef.current = Date.now();
    sim.current = { score: 0, lives: 3, round: 1, spawnT: 1, nextId: 0, invuln: 0, bestFloor: 0, flash: 0, popups: [] };
    resetStage();
    setScore(0); setLives(3); setRound(1);
    setGameOver(false);
    setStarted(true);
  }, []);

  const hold = (k: string) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); keys.current.add(k); },
    onPointerUp: () => keys.current.delete(k),
    onPointerLeave: () => keys.current.delete(k),
    onPointerCancel: () => keys.current.delete(k),
  });

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[8rem] leading-none animate-float">🛢️</p>
        <p className="font-display text-4xl text-foreground">BARREL DASH</p>
        <p className="text-sm text-muted-foreground max-w-sm mx-auto">Climb the ladders to the top girder. Jump barrels for points. ← → move · ↑ ↓ climb · Space jump.</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">CLIMB!</button>
      </div>
    );
  }

  if (gameOver) {
    return (
      <GameOverScreen
        gameId={gameId || "donkey-kong"}
        score={score}
        isWin={round > 1}
        statLine={`Reached round ${round} • ${difficulty.label}`}
        onRestart={restart}
        durationSeconds={Math.round((Date.now() - startRef.current) / 1000)}
        skipSave
      />
    );
  }

  const btn = "rounded-lg bg-muted px-4 py-3 font-bold touch-none select-none active:bg-muted/60";
  return (
    <div className="flex flex-col h-full w-full gap-2 touch-none">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-secondary">R{round} · {"♥".repeat(Math.max(0, lives))}</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="rounded-lg border border-border/30 max-h-full"
          style={{ aspectRatio: `${W}/${H}`, height: "100%", maxWidth: "100%", imageRendering: "pixelated" }}
        />
      </div>
      <div className="flex items-center justify-between gap-2 flex-shrink-0 px-1 pb-1">
        <div className="flex gap-2">
          <button aria-label="Left" className={btn} {...hold("L")}>←</button>
          <button aria-label="Right" className={btn} {...hold("R")}>→</button>
        </div>
        <div className="flex gap-2">
          <button aria-label="Climb up" className={btn} {...hold("U")}>↑</button>
          <button aria-label="Climb down" className={btn} {...hold("D")}>↓</button>
          <button
            aria-label="Jump"
            className="rounded-lg bg-primary px-5 py-3 text-primary-foreground font-display text-sm touch-none select-none"
            onPointerDown={(e) => { e.preventDefault(); jumpQueued.current = true; }}
          >JUMP</button>
        </div>
      </div>
    </div>
  );
}
