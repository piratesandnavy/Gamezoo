import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import GameOverScreen from "@/components/games/GameOverScreen";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useActivePet, buildPetFrames, drawPet, isDragonFormActive } from "@/lib/pet-sprite";
import { drawMiniDragon } from "@/lib/dragon-sprite";
import { playJump, playHit, playScore, playSplash, playLoseLife, playVictory } from "@/lib/game-sounds";

/** Road Hopper — neon expressway crossing on an rAF canvas with log drift and 5 home bays. */
const COLS = 11, ROWS = 13, CELL = 40;
const W = COLS * CELL, H = ROWS * CELL;
const BAYS = [1, 3, 5, 7, 9];
const SPEED: Record<DifficultyLevel, number> = { chill: 0.7, normal: 1, hard: 1.3, insane: 1.65 };

type LaneKind = "goal" | "water" | "safe" | "road" | "start";
interface Obj { x: number; len: number; kind: number }
interface Lane { kind: LaneKind; dir: 1 | -1; speed: number; objs: Obj[]; sinkPhase?: number }

const LAYOUT: LaneKind[] = ["goal", "water", "water", "water", "water", "water", "safe", "road", "road", "road", "road", "road", "start"];
const PALETTES = [
  { road: "#120a24", water: "#06203a", safe: "#1c0f33", line: "#ff2bd6", glow: "#22e6ff" },
  { road: "#0a1a1c", water: "#160a2e", safe: "#0e2622", line: "#39ff9e", glow: "#ffd23f" },
  { road: "#1f0a0a", water: "#0a1430", safe: "#2a1206", line: "#ff8a1f", glow: "#ff2b6a" },
];

function buildLanes(stage: number, mult: number): Lane[] {
  const s = mult * (1 + (stage - 1) * 0.12);
  return LAYOUT.map((kind, row) => {
    const dir: 1 | -1 = row % 2 ? 1 : -1;
    if (kind === "road") {
      const k = row - 7;
      const len = k === 2 ? 2.4 : 1.2;
      const count = k === 2 ? 2 : 3 + (stage > 2 ? 1 : 0);
      const speed = (1.4 + k * 0.45) * s;
      const gap = COLS / count + len;
      return { kind, dir, speed, objs: Array.from({ length: count }, (_, i) => ({ x: i * gap + Math.random(), len, kind: k })) };
    }
    if (kind === "water") {
      const k = row - 1;
      const turtles = k === 1 || k === 4;
      const len = turtles ? 3 : [2.5, 0, 4.5, 3.2, 0][k] || 3;
      const count = turtles ? 3 : 3;
      const speed = (0.9 + (k % 3) * 0.45) * s;
      const gap = (COLS + 4) / count;
      return { kind, dir, speed, sinkPhase: turtles && stage > 1 ? Math.random() * 6 : undefined,
        objs: Array.from({ length: count }, (_, i) => ({ x: i * gap, len, kind: turtles ? 1 : 0 })) };
    }
    return { kind, dir, speed: 0, objs: [] };
  });
}

interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string }

export default function FroggerGame({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activePet = useActivePet();
  const petFramesRef = useRef<HTMLCanvasElement[] | null>(null);
  const dragonRef = useRef(false);
  dragonRef.current = isDragonFormActive(activePet);
  useEffect(() => { petFramesRef.current = buildPetFrames(activePet?.species); }, [activePet?.species]);

  const [phase, setPhase] = useState<"intro" | "play" | "over">("intro");
  const [level, setLevel] = useState<DifficultyLevel>("normal");
  const [hud, setHud] = useState({ score: 0, lives: 3, stage: 1, homes: 0 });
  const [flash, setFlash] = useState(false);
  const savedRef = useRef(false);
  const startRef = useRef(Date.now());

  const sim = useRef({
    lanes: buildLanes(1, 1), px: 5, py: 12, hopT: 1, fromX: 5, fromY: 12, facing: 1 as 1 | -1,
    score: 0, lives: 3, stage: 1, homes: [] as number[], furthest: 12, timeLeft: 30, dead: 0,
    particles: [] as Particle[], t: 0, queue: [] as [number, number][], mult: 1,
  });

  const resetHopper = () => {
    const s = sim.current;
    Object.assign(s, { px: 5, py: 12, fromX: 5, fromY: 12, hopT: 1, furthest: 12, timeLeft: 30, dead: 0, queue: [] });
  };

  const begin = useCallback(() => {
    const mult = SPEED[level];
    sim.current = { ...sim.current, lanes: buildLanes(1, mult), score: 0, lives: 3, stage: 1, homes: [], particles: [], t: 0, mult };
    resetHopper();
    savedRef.current = false;
    startRef.current = Date.now();
    setHud({ score: 0, lives: 3, stage: 1, homes: 0 });
    setPhase("play");
  }, [level]);

  useSpaceStart(begin, phase !== "play");

  const hop = useCallback((dx: number, dy: number) => {
    const s = sim.current;
    if (s.dead > 0) return;
    if (s.hopT < 1) { if (s.queue.length < 1) s.queue.push([dx, dy]); return; }
    const nx = Math.round(s.px) + dx, ny = s.py + dy;
    if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return;
    s.fromX = s.px; s.fromY = s.py; s.px = nx; s.py = ny; s.hopT = 0;
    if (dx) s.facing = dx > 0 ? 1 : -1;
    if (ny < s.furthest) { s.furthest = ny; s.score += 10; }
    try { playJump(); } catch { /* audio */ }
  }, []);

  // Keyboard
  useEffect(() => {
    if (phase !== "play") return;
    const map: Record<string, [number, number]> = {
      ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
      ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      const m = map[e.code];
      if (!m) return;
      e.preventDefault();
      hop(m[0], m[1]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, hop]);

  // Swipe / tap
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => { touchRef.current = { x: e.clientX, y: e.clientY }; };
  const onPointerUp = (e: React.PointerEvent) => {
    const st = touchRef.current; touchRef.current = null;
    if (!st || phase !== "play") return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) { hop(0, -1); return; }
    if (Math.abs(dx) > Math.abs(dy)) hop(dx > 0 ? 1 : -1, 0); else hop(0, dy > 0 ? 1 : -1);
  };

  // Main loop
  useEffect(() => {
    if (phase !== "play") return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0, last = performance.now(), hudTick = 0;

    const burst = (x: number, y: number, color: string, n = 18) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = 40 + Math.random() * 120;
        sim.current.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.6 + Math.random() * 0.4, color });
      }
    };

    const die = (why: "road" | "water" | "time") => {
      const s = sim.current;
      if (s.dead > 0) return;
      s.dead = 1.1;
      s.lives -= 1;
      burst(s.px * CELL + CELL / 2, s.py * CELL + CELL / 2, why === "water" ? "#22e6ff" : "#ff2b6a", 26);
      setFlash(true); setTimeout(() => setFlash(false), 180);
      try { why === "water" ? playSplash() : playHit(); playLoseLife(); } catch { /* audio */ }
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const s = sim.current;
      s.t += dt;
      const pal = PALETTES[(s.stage - 1) % PALETTES.length];

      // Move lanes continuously, wrap with off-screen buffer
      for (const lane of s.lanes) {
        if (!lane.speed) continue;
        for (const o of lane.objs) {
          o.x += lane.dir * lane.speed * dt;
          if (lane.dir > 0 && o.x > COLS + 1) o.x -= COLS + 2 + o.len;
          if (lane.dir < 0 && o.x + o.len < -1) o.x += COLS + 2 + o.len;
        }
      }

      if (s.dead > 0) {
        s.dead -= dt;
        if (s.dead <= 0) {
          if (s.lives <= 0) {
            if (!savedRef.current) { savedRef.current = true; onGameOver(s.score, Math.floor((Date.now() - startRef.current) / 1000)); }
            setHud({ score: s.score, lives: 0, stage: s.stage, homes: s.homes.length });
            setPhase("over");
            return;
          }
          resetHopper();
        }
      } else {
        // Hop animation
        if (s.hopT < 1) {
          s.hopT = Math.min(1, s.hopT + dt / 0.11);
          if (s.hopT >= 1 && s.queue.length) { const [qx, qy] = s.queue.shift()!; hop(qx, qy); }
        }
        s.timeLeft -= dt;
        if (s.timeLeft <= 0) die("time");

        const lane = s.lanes[s.py];
        const landed = s.hopT >= 1;
        if (landed && lane.kind === "road") {
          for (const o of lane.objs) {
            if (s.px + 0.78 > o.x + 0.08 && s.px + 0.22 < o.x + o.len - 0.08) { die("road"); break; }
          }
        } else if (landed && lane.kind === "water") {
          const ride = lane.objs.find(o => {
            const sunk = lane.sinkPhase !== undefined && Math.sin(s.t * 1.2 + lane.sinkPhase + o.x * 0.2) > 0.75;
            return !sunk && s.px + 0.5 > o.x && s.px + 0.5 < o.x + o.len;
          });
          if (!ride) die("water");
          else {
            s.px += lane.dir * lane.speed * dt; // drift with the log
            if (s.px < -0.3 || s.px > COLS - 0.7) die("water");
          }
        } else if (landed && lane.kind === "goal") {
          const col = Math.round(s.px);
          const bay = BAYS.find(b => Math.abs(b - s.px) < 0.6);
          if (bay === undefined || s.homes.includes(bay)) die("road");
          else {
            s.homes.push(bay);
            s.score += 50 + Math.floor(s.timeLeft) * 2;
            burst(bay * CELL + CELL / 2, CELL / 2, pal.glow, 30);
            try { playScore(); } catch { /* audio */ }
            if (s.homes.length === BAYS.length) {
              s.score += 500 * s.stage;
              s.stage += 1; s.homes = [];
              s.lanes = buildLanes(s.stage, s.mult);
              try { playVictory(); } catch { /* audio */ }
            }
            void col;
            resetHopper();
          }
        }
      }

      // Particles
      s.particles = s.particles.filter(p => (p.life -= dt) > 0);
      for (const p of s.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; }

      // ── Render ──
      ctx.fillStyle = "#05030c"; ctx.fillRect(0, 0, W, H);
      s.lanes.forEach((lane, row) => {
        const y = row * CELL;
        if (lane.kind === "water") {
          ctx.fillStyle = pal.water; ctx.fillRect(0, y, W, CELL);
          ctx.strokeStyle = "rgba(34,230,255,0.18)"; ctx.lineWidth = 1;
          ctx.beginPath();
          for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y + CELL / 2 + Math.sin(x * 0.05 + s.t * 2 + row) * 4);
          ctx.stroke();
        } else if (lane.kind === "road") {
          ctx.fillStyle = pal.road; ctx.fillRect(0, y, W, CELL);
          if (row < 11) { ctx.strokeStyle = pal.line; ctx.globalAlpha = 0.35; ctx.setLineDash([14, 12]); ctx.beginPath(); ctx.moveTo(0, y + CELL); ctx.lineTo(W, y + CELL); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
        } else if (lane.kind === "goal") {
          ctx.fillStyle = "#0b0718"; ctx.fillRect(0, y, W, CELL);
          for (const b of BAYS) {
            const filled = s.homes.includes(b);
            ctx.strokeStyle = pal.glow; ctx.lineWidth = 2; ctx.shadowColor = pal.glow; ctx.shadowBlur = filled ? 16 : 6;
            ctx.strokeRect(b * CELL + 3, y + 4, CELL - 6, CELL - 8);
            ctx.shadowBlur = 0;
            if (filled) { ctx.fillStyle = pal.glow; ctx.globalAlpha = 0.35; ctx.fillRect(b * CELL + 3, y + 4, CELL - 6, CELL - 8); ctx.globalAlpha = 1; ctx.font = "20px serif"; ctx.textAlign = "center"; ctx.fillText("★", b * CELL + CELL / 2, y + 27); }
          }
        } else {
          ctx.fillStyle = pal.safe; ctx.fillRect(0, y, W, CELL);
          ctx.strokeStyle = pal.line; ctx.globalAlpha = 0.5; ctx.strokeRect(0.5, y + 0.5, W - 1, CELL - 1); ctx.globalAlpha = 1;
        }

        for (const o of lane.objs) {
          const ox = o.x * CELL, ow = o.len * CELL;
          if (lane.kind === "road") {
            const colors = ["#ff2b6a", "#22e6ff", "#ffd23f", "#b14bff", "#39ff9e"];
            const c = colors[o.kind % colors.length];
            ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 12;
            ctx.beginPath(); ctx.roundRect(ox + 3, y + 8, ow - 6, CELL - 16, 6); ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = "rgba(255,255,255,0.75)";
            const front = lane.dir > 0 ? ox + ow - 7 : ox + 4;
            ctx.fillRect(front, y + 11, 3, 4); ctx.fillRect(front, y + CELL - 15, 3, 4);
            // headlight cone
            const g = ctx.createLinearGradient(lane.dir > 0 ? ox + ow : ox, 0, lane.dir > 0 ? ox + ow + 30 : ox - 30, 0);
            g.addColorStop(0, "rgba(255,255,220,0.25)"); g.addColorStop(1, "rgba(255,255,220,0)");
            ctx.fillStyle = g; ctx.fillRect(lane.dir > 0 ? ox + ow : ox - 30, y + 8, 30, CELL - 16);
          } else if (lane.kind === "water") {
            const sunkAmt = lane.sinkPhase !== undefined ? Math.sin(s.t * 1.2 + lane.sinkPhase + o.x * 0.2) : -1;
            if (o.kind === 1) {
              ctx.globalAlpha = sunkAmt > 0.75 ? 0.15 : sunkAmt > 0.4 ? 0.55 : 1;
              for (let i = 0; i < Math.round(o.len); i++) {
                ctx.fillStyle = "#39ff9e"; ctx.shadowColor = "#39ff9e"; ctx.shadowBlur = 8;
                ctx.beginPath(); ctx.arc(ox + i * CELL + CELL / 2, y + CELL / 2, CELL / 2 - 6, 0, Math.PI * 2); ctx.fill();
              }
              ctx.globalAlpha = 1; ctx.shadowBlur = 0;
            } else {
              ctx.fillStyle = "#6b3a1f"; ctx.strokeStyle = "#ff8a1f"; ctx.lineWidth = 2;
              ctx.beginPath(); ctx.roundRect(ox + 2, y + 7, ow - 4, CELL - 14, 10); ctx.fill(); ctx.stroke();
            }
          }
        }
      });

      // Hopper
      if (s.dead <= 0 || Math.floor(s.t * 12) % 2 === 0) {
        const e = s.hopT < 1 ? s.hopT : 1;
        const hx = (s.fromX + (s.px - s.fromX) * (s.hopT < 1 ? e : 1)) * CELL + CELL / 2;
        const hy = (s.fromY + (s.py - s.fromY) * (s.hopT < 1 ? e : 1)) * CELL + CELL / 2 - Math.sin(e * Math.PI) * 8;
        const sq = s.hopT < 1 ? 1 + Math.sin(e * Math.PI) * 0.15 : 1;
        ctx.save(); ctx.translate(hx, hy); ctx.scale(1 / sq, sq);
        if (s.dead > 0) ctx.globalAlpha = 0.5;
        if (dragonRef.current) drawMiniDragon(ctx, 0, 0, 36, s.t * 60, { facing: s.facing });
        else if (petFramesRef.current) drawPet(ctx, petFramesRef.current, s.t * 60, 0, 0, 34, { flipX: s.facing < 0 });
        else {
          ctx.fillStyle = "#39ff9e"; ctx.shadowColor = "#39ff9e"; ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
          ctx.fillStyle = "#05030c"; ctx.fillRect(-6, -6, 4, 4); ctx.fillRect(2, -6, 4, 4);
        }
        ctx.restore();
      }

      for (const p of s.particles) { ctx.globalAlpha = Math.min(1, p.life * 1.5); ctx.fillStyle = p.color; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); }
      ctx.globalAlpha = 1;

      // Timer bar
      ctx.fillStyle = s.timeLeft < 8 ? "#ff2b6a" : pal.glow;
      ctx.fillRect(0, H - 4, (Math.max(0, s.timeLeft) / 30) * W, 4);

      hudTick += dt;
      if (hudTick > 0.1) { hudTick = 0; setHud({ score: s.score, lives: s.lives, stage: s.stage, homes: s.homes.length }); }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, hop, onGameOver]);

  const Pad = ({ dx, dy, label }: { dx: number; dy: number; label: string }) => (
    <button
      type="button" aria-label={label}
      onPointerDown={(e) => { e.stopPropagation(); hop(dx, dy); }}
      className="flex h-14 w-14 items-center justify-center rounded-xl border border-primary/40 bg-card/70 text-xl text-primary active:bg-primary/20"
    >
      {label === "Up" ? "▲" : label === "Down" ? "▼" : label === "Left" ? "◀" : "▶"}
    </button>
  );

  if (phase === 'over') return <GameOverScreen gameId="frogger" score={hud.score} statLine={`Stage ${hud.stage} · ${hud.homes} bays filled`} onRestart={begin} skipSave />;

  return (
    <div className="mx-auto w-full max-w-[460px] select-none">
      {phase !== "over" && (
        <div className="mb-2 flex items-center justify-between px-1 font-display text-[10px] tracking-widest text-muted-foreground">
          <span>STAGE <span className="text-primary">{hud.stage}</span></span>
          <span>HOME <span className="text-primary">{hud.homes}/5</span></span>
          <span>{"♥".repeat(Math.max(0, hud.lives))}</span>
          <span className="text-foreground">{hud.score}</span>
        </div>
      )}
      <div
        className="relative w-full touch-none"
        style={{ aspectRatio: `${W}/${H}`, maxHeight: "68vh" }}
        onPointerDown={onPointerDown} onPointerUp={onPointerUp}
      >
        <canvas ref={canvasRef} width={W} height={H}
          className={`absolute inset-0 h-full w-full rounded-lg border ${flash ? "border-destructive shadow-[0_0_24px_hsl(var(--destructive))]" : "border-border"}`} />
        {phase === "intro" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-lg bg-background/85 p-5 text-center backdrop-blur-sm">
            <h2 className="font-display text-2xl tracking-widest text-primary">ROAD HOPPER</h2>
            <p className="max-w-xs text-sm text-muted-foreground">
              Cross the neon expressway, ride the drifting logs, and land in all five home bays to clear the stage.
            </p>
            <p className="text-[11px] text-muted-foreground">Arrows / WASD · swipe · tap to hop forward</p>
            <DifficultyPicker value={level} onChange={setLevel} />
            <button onClick={begin} className="min-h-11 rounded-lg bg-primary px-8 py-2 font-display text-primary-foreground shadow-lg">START</button>
          </motion.div>
        )}
      </div>

      {phase === "play" && (
        <div className="mt-3 grid grid-cols-3 justify-items-center gap-1 lg:hidden">
          <span /><Pad dx={0} dy={-1} label="Up" /><span />
          <Pad dx={-1} dy={0} label="Left" /><Pad dx={0} dy={1} label="Down" /><Pad dx={1} dy={0} label="Right" />
        </div>
      )}

      {phase === "over" && (
        <div className="mt-3">
          <GameOverScreen
            gameId="frogger"
            score={hud.score}
            statLine={`Reached stage ${hud.stage} · ${hud.homes} bay${hud.homes === 1 ? "" : "s"} filled`}
            onRestart={begin}
            skipSave
          />
        </div>
      )}
    </div>
  );
}
