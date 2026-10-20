import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowDown, ArrowUp, Pause, Play, RotateCcw } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { Button } from "@/components/ui/button";
import GameOverScreen from "@/components/games/GameOverScreen";
import { useSpaceStart } from "@/hooks/use-space-start";
import { type DifficultyLevel } from "@/hooks/use-difficulty";
import { buildPetFrames, drawPet, isDragonFormActive, useActivePet } from "@/lib/pet-sprite";
import { drawMiniDragon } from "@/lib/dragon-sprite";
import { playCombo, playGameOver, playHit, playJump, playScore, playVictory } from "@/lib/game-sounds";

const W = 960;
const H = 540;
const GROUND = 425;
const PLAYER_X = 175;
const TRACK_BEATS = 96;

type Grade = "PERFECT" | "GOOD" | "MISS";
type EventKind = "jump" | "duck" | "pulse";
type Phase = "ready" | "playing" | "paused" | "over" | "complete";

interface BeatEvent { beat: number; kind: EventKind; lane?: number }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string }

const TRACK: BeatEvent[] = [
  { beat: 6, kind: "jump" }, { beat: 10, kind: "jump" }, { beat: 14, kind: "duck" },
  { beat: 18, kind: "jump" }, { beat: 21, kind: "pulse", lane: 1 }, { beat: 24, kind: "duck" },
  { beat: 28, kind: "jump" }, { beat: 30, kind: "jump" }, { beat: 34, kind: "duck" },
  { beat: 38, kind: "pulse", lane: 0 }, { beat: 42, kind: "jump" }, { beat: 45, kind: "duck" },
  { beat: 48, kind: "jump" }, { beat: 50, kind: "pulse", lane: 1 }, { beat: 53, kind: "duck" },
  { beat: 57, kind: "jump" }, { beat: 59, kind: "jump" }, { beat: 62, kind: "duck" },
  { beat: 65, kind: "pulse", lane: 0 }, { beat: 68, kind: "jump" }, { beat: 70, kind: "duck" },
  { beat: 73, kind: "jump" }, { beat: 76, kind: "pulse", lane: 1 }, { beat: 79, kind: "duck" },
  { beat: 82, kind: "jump" }, { beat: 84, kind: "jump" }, { beat: 87, kind: "duck" },
  { beat: 90, kind: "pulse", lane: 0 },
];

const SETTINGS: Record<DifficultyLevel, { bpm: number; grace: number; label: string }> = {
  chill: { bpm: 104, grace: 18, label: "CHILL" },
  normal: { bpm: 118, grace: 12, label: "NORMAL" },
  hard: { bpm: 132, grace: 7, label: "HARD" },
  insane: { bpm: 146, grace: 3, label: "INSANE" },
};

interface Simulation {
  phase: Phase;
  elapsed: number;
  lastTime: number;
  playerY: number;
  velocityY: number;
  ducking: boolean;
  jumpHeld: boolean;
  bufferedJump: number;
  coyote: number;
  score: number;
  combo: number;
  bestCombo: number;
  lives: number;
  resolved: Set<number>;
  lastJumpBeat: number;
  duckStartBeat: number;
  particles: Particle[];
  grade: Grade | null;
  gradeLife: number;
  flash: number;
}

const initialSimulation = (lives: number): Simulation => ({
  phase: "ready", elapsed: 0, lastTime: 0, playerY: GROUND, velocityY: 0,
  ducking: false, jumpHeld: false, bufferedJump: 0, coyote: 0, score: 0,
  combo: 0, bestCombo: 0, lives, resolved: new Set(), lastJumpBeat: -20,
  duckStartBeat: -20, particles: [], grade: null, gradeLife: 0, flash: 0,
});

export default function BeatBlock({ gameId, onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<Simulation>(initialSimulation(3));
  const rafRef = useRef<number>();
  const savedRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const pet = useActivePet();
  const petFrames = useMemo(() => buildPetFrames(pet?.species), [pet?.species]);
  const dragonActive = isDragonFormActive(pet);
  const [phase, setPhase] = useState<Phase>("ready");
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [progress, setProgress] = useState(0);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("normal");
  const settings = SETTINGS[difficulty];
  const sector = Math.min(4, Math.floor(progress / 25) + 1);

  const reset = useCallback(() => {
    const lives = difficulty === "chill" ? 5 : difficulty === "normal" ? 4 : difficulty === "hard" ? 3 : 2;
    simRef.current = initialSimulation(lives);
    savedRef.current = false;
    setScore(0); setCombo(0); setProgress(0); setPhase("ready");
  }, [difficulty]);

  const start = useCallback(() => {
    const sim = simRef.current;
    if (sim.phase === "paused") { sim.phase = "playing"; sim.lastTime = performance.now(); setPhase("playing"); return; }
    if (sim.phase !== "ready") return;
    sim.phase = "playing"; sim.lastTime = performance.now(); setPhase("playing");
    playScore(false);
  }, []);

  const jumpDown = useCallback(() => {
    const sim = simRef.current;
    if (sim.phase !== "playing") return;
    sim.jumpHeld = true; sim.bufferedJump = 0.13;
  }, []);
  const jumpUp = useCallback(() => { simRef.current.jumpHeld = false; }, []);
  const duckDown = useCallback(() => {
    const sim = simRef.current;
    if (sim.phase !== "playing") return;
    sim.ducking = true;
    sim.duckStartBeat = sim.elapsed / (60 / settings.bpm);
  }, [settings.bpm]);
  const duckUp = useCallback(() => { simRef.current.ducking = false; }, []);

  useSpaceStart(start, phase === "ready" || phase === "paused");

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (simRef.current.phase !== "playing") return;
      if (["Space", "ArrowUp", "ArrowDown"].includes(event.code)) event.preventDefault();
      if ((event.code === "Space" || event.code === "ArrowUp") && !event.repeat) jumpDown();
      if (event.code === "ArrowDown") duckDown();
      if (event.code === "KeyP") { simRef.current.phase = "paused"; setPhase("paused"); }
    };
    const keyUp = (event: KeyboardEvent) => {
      if (event.code === "Space" || event.code === "ArrowUp") jumpUp();
      if (event.code === "ArrowDown") duckUp();
    };
    window.addEventListener("keydown", keyDown, { passive: false });
    window.addEventListener("keyup", keyUp);
    return () => { window.removeEventListener("keydown", keyDown); window.removeEventListener("keyup", keyUp); };
  }, [duckDown, duckUp, jumpDown, jumpUp]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const beatSeconds = 60 / settings.bpm;
    const travelBeats = 4;
    const css = getComputedStyle(document.documentElement);
    const token = (name: string, fallback: string) => {
      const value = css.getPropertyValue(name).trim();
      return value ? `hsl(${value})` : fallback;
    };
    const colors = {
      bg: token("--background", "#07090f"), fg: token("--foreground", "#f4f4f5"),
      primary: token("--primary", "#22d3ee"), secondary: token("--secondary", "#ec4899"),
      yellow: token("--neon-yellow", "#facc15"), muted: token("--muted-foreground", "#71717a"),
      destructive: token("--destructive", "#ef4444"),
    };

    const emit = (x: number, y: number, color: string, count: number) => {
      for (let i = 0; i < count; i++) simRef.current.particles.push({
        x, y, vx: (Math.random() - 0.5) * 170, vy: (Math.random() - 0.5) * 130,
        life: 0.45 + Math.random() * 0.3, color,
      });
    };

    const gradeEvent = (event: BeatEvent, beat: number): Grade => {
      const target = event.kind === "jump" ? event.beat - 0.68 : event.beat - 0.18;
      const input = event.kind === "jump" ? simRef.current.lastJumpBeat : simRef.current.duckStartBeat;
      const delta = Math.abs(input - target);
      if (delta <= 0.18) return "PERFECT";
      if (delta <= 0.48) return "GOOD";
      return beat > event.beat ? "MISS" : "GOOD";
    };

    const finish = (won: boolean) => {
      const sim = simRef.current;
      sim.phase = won ? "complete" : "over";
      setPhase(sim.phase); setScore(sim.score); setCombo(sim.combo);
      won ? playVictory() : playGameOver();
      if (!savedRef.current) {
        savedRef.current = true;
        onGameOver(sim.score, Math.round(sim.elapsed), won);
      }
    };

    const drawTunnel = (beat: number) => {
      ctx.fillStyle = colors.bg; ctx.fillRect(0, 0, W, H);
      const pulse = Math.max(0, 1 - (beat % 1) * 3.5);
      ctx.save(); ctx.translate(W / 2, 235);
      for (let i = 0; i < 11; i++) {
        const depth = ((i / 11 + (beat % 1) / 11) % 1);
        const width = 80 + depth * 900; const height = 35 + depth * 430;
        ctx.strokeStyle = i % 2 ? colors.primary : colors.secondary;
        ctx.globalAlpha = 0.05 + depth * 0.14 + pulse * 0.05;
        ctx.lineWidth = 1.5; ctx.strokeRect(-width / 2, -height / 2, width, height);
      }
      ctx.restore(); ctx.globalAlpha = 1;
      ctx.fillStyle = colors.primary; ctx.globalAlpha = 0.11 + pulse * 0.12;
      ctx.fillRect(0, GROUND + 31, W, 2); ctx.globalAlpha = 1;
      for (let i = 0; i < 24; i++) {
        const x = ((i * 83 - beat * 95) % (W + 80)) - 40;
        ctx.fillStyle = i % 2 ? colors.primary : colors.secondary; ctx.globalAlpha = 0.18;
        ctx.fillRect(x, GROUND + 38, 54, 2);
      }
      ctx.globalAlpha = 1;
    };

    const drawEvent = (event: BeatEvent, x: number) => {
      ctx.save();
      if (event.kind === "jump") {
        ctx.shadowColor = colors.secondary; ctx.shadowBlur = 18; ctx.fillStyle = colors.secondary;
        ctx.beginPath(); ctx.moveTo(x, GROUND + 28); ctx.lineTo(x + 27, GROUND - 18); ctx.lineTo(x + 54, GROUND + 28); ctx.closePath(); ctx.fill();
        ctx.fillStyle = colors.bg; ctx.beginPath(); ctx.moveTo(x + 17, GROUND + 23); ctx.lineTo(x + 27, GROUND + 5); ctx.lineTo(x + 37, GROUND + 23); ctx.closePath(); ctx.fill();
      } else if (event.kind === "duck") {
        ctx.shadowColor = colors.yellow; ctx.shadowBlur = 16; ctx.fillStyle = colors.yellow;
        ctx.fillRect(x, GROUND - 73, 68, 18); ctx.fillRect(x + 5, GROUND - 53, 7, 18); ctx.fillRect(x + 56, GROUND - 53, 7, 18);
      } else {
        const y = event.lane === 0 ? GROUND - 105 : GROUND - 25;
        ctx.shadowColor = colors.primary; ctx.shadowBlur = 14; ctx.strokeStyle = colors.primary; ctx.lineWidth = 6;
        ctx.strokeRect(x, y, 18, 55);
      }
      ctx.restore();
    };

    const frame = (now: number) => {
      const sim = simRef.current;
      const dt = sim.lastTime ? Math.min(0.034, (now - sim.lastTime) / 1000) : 0;
      sim.lastTime = now;
      if (sim.phase === "playing") {
        sim.elapsed += dt;
        const beat = sim.elapsed / beatSeconds;
        sim.bufferedJump = Math.max(0, sim.bufferedJump - dt);
        const grounded = sim.playerY >= GROUND - 0.5;
        sim.coyote = grounded ? 0.1 : Math.max(0, sim.coyote - dt);
        if (sim.bufferedJump > 0 && sim.coyote > 0) {
          sim.velocityY = -610; sim.bufferedJump = 0; sim.coyote = 0; sim.lastJumpBeat = beat; playJump();
        }
        const gravity = sim.jumpHeld && sim.velocityY < 0 ? 1320 : 2050;
        sim.velocityY += gravity * dt; sim.playerY += sim.velocityY * dt;
        if (sim.playerY > GROUND) { sim.playerY = GROUND; sim.velocityY = 0; }

        TRACK.forEach((event, index) => {
          if (sim.resolved.has(index)) return;
          const x = PLAYER_X + (event.beat - beat) * ((W - PLAYER_X + 90) / travelBeats);
          if (x < PLAYER_X - settings.grace) {
            sim.resolved.add(index);
            const safe = event.kind === "jump" ? sim.playerY < GROUND - 48 : event.kind === "duck" ? sim.ducking && sim.playerY >= GROUND - 2 : (event.lane === 0 ? sim.ducking : sim.playerY < GROUND - 42);
            const grade = safe ? gradeEvent(event, beat) : "MISS";
            sim.grade = grade; sim.gradeLife = 0.7;
            if (grade === "MISS") {
              sim.combo = 0; sim.lives -= 1; sim.flash = 0.35; playHit(); emit(PLAYER_X, sim.playerY - 24, colors.destructive, 16);
              if (sim.lives <= 0) finish(false);
            } else {
              sim.combo += 1; sim.bestCombo = Math.max(sim.bestCombo, sim.combo);
              sim.score += (grade === "PERFECT" ? 150 : 90) * (1 + Math.min(4, Math.floor(sim.combo / 5)));
              grade === "PERFECT" ? playCombo(sim.combo) : playScore(false);
              emit(PLAYER_X + 10, sim.playerY - 24, grade === "PERFECT" ? colors.primary : colors.yellow, 10);
            }
            setScore(sim.score); setCombo(sim.combo);
          }
        });
        sim.gradeLife = Math.max(0, sim.gradeLife - dt); sim.flash = Math.max(0, sim.flash - dt);
        sim.particles.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
        sim.particles = sim.particles.filter((p) => p.life > 0);
        setProgress(Math.min(100, (beat / TRACK_BEATS) * 100));
        if (beat >= TRACK_BEATS && sim.phase === "playing") finish(true);
      }

      const beat = sim.elapsed / beatSeconds;
      drawTunnel(beat);
      TRACK.forEach((event) => {
        const x = PLAYER_X + (event.beat - beat) * ((W - PLAYER_X + 90) / travelBeats);
        if (x > -100 && x < W + 100) drawEvent(event, x);
      });

      ctx.save();
      const playerHeight = sim.ducking && sim.playerY >= GROUND - 2 ? 32 : 58;
      ctx.translate(PLAYER_X, sim.playerY - playerHeight / 2);
      ctx.fillStyle = colors.fg; ctx.shadowColor = colors.primary; ctx.shadowBlur = 22;
      ctx.beginPath(); ctx.moveTo(-21, -playerHeight / 2); ctx.lineTo(18, -playerHeight / 2 + 6); ctx.lineTo(22, playerHeight / 2); ctx.lineTo(-18, playerHeight / 2 - 4); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = colors.bg; ctx.fillRect(-10, -playerHeight / 2 + 10, 18, 4);
      ctx.restore();

      if (pet) {
        const petX = 112; const petY = sim.playerY - (sim.ducking ? 44 : 69);
        if (dragonActive) drawMiniDragon(ctx, petX, petY, 42, beat * 3, { facing: 1 });
        else if (petFrames) drawPet(ctx, petFrames, beat * 5, petX, petY, 38, { speed: 5 });
      }

      sim.particles.forEach((p) => { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, 4, 4); });
      ctx.globalAlpha = 1;
      if (sim.grade && sim.gradeLife > 0) {
        ctx.textAlign = "center"; ctx.font = "700 25px monospace";
        ctx.fillStyle = sim.grade === "PERFECT" ? colors.primary : sim.grade === "GOOD" ? colors.yellow : colors.destructive;
        ctx.fillText(sim.grade, W / 2, 105 - (0.7 - sim.gradeLife) * 25);
      }
      if (sim.flash > 0) { ctx.globalAlpha = sim.flash; ctx.fillStyle = colors.destructive; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
      if (sim.phase === "ready" || sim.phase === "paused") {
        ctx.fillStyle = colors.bg; ctx.globalAlpha = 0.72; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
        ctx.textAlign = "center"; ctx.fillStyle = colors.fg; ctx.font = "700 28px monospace";
        ctx.fillText(sim.phase === "paused" ? "SIGNAL PAUSED" : "SYNCHRONIZE", W / 2, H / 2 - 5);
        ctx.fillStyle = colors.muted; ctx.font = "15px monospace"; ctx.fillText("READ THE SHAPES. MOVE ON THE PULSE.", W / 2, H / 2 + 28);
      }
      rafRef.current = requestAnimationFrame(frame);
    };
    rafRef.current = requestAnimationFrame(frame);
    return () => { if (rafRef.current !== undefined) cancelAnimationFrame(rafRef.current); };
  }, [dragonActive, onGameOver, pet, petFrames, settings.bpm, settings.grace]);

  const togglePause = () => {
    const sim = simRef.current;
    if (sim.phase === "playing") { sim.phase = "paused"; setPhase("paused"); }
    else if (sim.phase === "paused") start();
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    touchStartRef.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = event.currentTarget.getBoundingClientRect();
    if (event.clientY - rect.top > rect.height * 0.58) duckDown(); else jumpDown();
  };
  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const startPoint = touchStartRef.current;
    if (startPoint && event.clientY - startPoint.y > 26) duckDown();
    else duckUp();
    jumpUp(); touchStartRef.current = null;
  };

  if (phase === "over" || phase === "complete") {
    return <GameOverScreen gameId={gameId} score={score} isWin={phase === "complete"} statLine={`${simRef.current.bestCombo} best combo · ${settings.label} · ${phase === "complete" ? "TRACK CLEARED" : "SIGNAL LOST"}`} onRestart={reset} durationSeconds={Math.round(simRef.current.elapsed)} skipSave />;
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 touch-none select-none">
      <div className="flex h-9 items-center justify-between gap-2 font-mono text-xs tracking-wider">
        <div className="flex items-center gap-3"><span className="text-primary">{score.toLocaleString()}</span><span className="text-muted-foreground">COMBO {combo}</span><span className="hidden text-muted-foreground sm:inline">SECTOR {sector}/4</span></div>
        <div className="flex items-center gap-1.5 text-muted-foreground"><Activity className="h-3.5 w-3.5 text-secondary" />{settings.bpm} BPM</div>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={togglePause} aria-label={phase === "paused" ? "Resume" : "Pause"}>{phase === "paused" ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</Button>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-[width] duration-100" style={{ width: `${progress}%` }} /></div>
      <canvas ref={canvasRef} width={W} height={H} className="aspect-video w-full border-y border-primary/30 bg-background shadow-[inset_0_0_35px_hsl(var(--primary)/0.12)] sm:rounded-md sm:border" onPointerDown={handlePointerDown} onPointerUp={handlePointerUp} onPointerCancel={() => { jumpUp(); duckUp(); }} aria-label="Beat Block rhythm runner" />
      {phase === "ready" && (
        <div className="space-y-3 text-center">
          <div className="flex justify-center gap-1.5">
            {(Object.keys(SETTINGS) as DifficultyLevel[]).map((level) => <Button key={level} size="sm" variant={difficulty === level ? "default" : "outline"} className="h-8 px-2.5 font-mono text-[10px]" onClick={() => setDifficulty(level)}>{SETTINGS[level].label}</Button>)}
          </div>
          <p className="text-xs text-muted-foreground"><ArrowUp className="mr-1 inline h-3.5 w-3.5" />tap / Space to jump · <ArrowDown className="mx-1 inline h-3.5 w-3.5" />hold low / ↓ to duck</p>
          <Button onClick={start} className="min-w-40 font-display tracking-widest"><Play className="mr-2 h-4 w-4" />START TRACK</Button>
        </div>
      )}
      {phase === "paused" && <Button variant="outline" onClick={reset} className="mx-auto"><RotateCcw className="mr-2 h-4 w-4" />RESTART</Button>}
    </div>
  );
}