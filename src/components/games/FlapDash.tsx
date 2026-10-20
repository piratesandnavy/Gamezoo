import { emitLiveScore } from '@/lib/live-score';
import { getDragonBuffs } from '@/lib/dragon-buffs';
import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useActivePet, buildPetFrames, drawPet, isDragonFormActive } from "@/lib/pet-sprite";
import { drawMiniDragon } from "@/lib/dragon-sprite";
import { useEquippedCosmetic, drawFlapTrail } from "@/lib/game-skins";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import { useSpaceStart } from "@/hooks/use-space-start";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import GameOverScreen from "@/components/games/GameOverScreen";
import { playGameOver, playScore } from "@/lib/game-sounds";

const W = 300, H = 450, G = 0.35, FLAP = -5.5;
const PIPES_PER_LEVEL = 10;

interface Pipe { x: number; gapY: number; gapH: number; passed: boolean }

interface LevelTheme { name: string; sky: [string, string, string]; cloud: string; ground: string; grass: string; pipe: string; lip: string; pet: boolean }
const LEVELS: LevelTheme[] = [
  { name: "SUNNY SKIES", sky: ["#4fc3f7", "#81d4fa", "#a5d6a7"], cloud: "rgba(255,255,255,0.85)", ground: "#8d6e63", grass: "#a5d6a7", pipe: "#43a047", lip: "#2e7d32", pet: false },
  { name: "TWILIGHT · PET FLIGHT", sky: ["#5c2a7a", "#e1707a", "#ffb74d"], cloud: "rgba(255,220,230,0.6)", ground: "#4e342e", grass: "#8e5b3c", pipe: "#7b1fa2", lip: "#4a148c", pet: true },
  { name: "MIDNIGHT", sky: ["#0b1033", "#1a237e", "#283593"], cloud: "rgba(200,210,255,0.25)", ground: "#212121", grass: "#37474f", pipe: "#00838f", lip: "#005662", pet: false },
  { name: "CYBER ZONE · PET ASCENT", sky: ["#0d0221", "#2a0a4a", "#ff2a6d"], cloud: "rgba(5,217,232,0.35)", ground: "#120024", grass: "#05d9e8", pipe: "#ff2a6d", lip: "#d1f7ff", pet: true },
];
const levelOf = (score: number) => Math.floor(score / PIPES_PER_LEVEL);
const themeOf = (lvl: number) => LEVELS[Math.min(lvl, LEVELS.length - 1)];

function drawBackground(ctx: CanvasRenderingContext2D, th: LevelTheme = LEVELS[0]) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, th.sky[0]); grad.addColorStop(0.7, th.sky[1]); grad.addColorStop(1, th.sky[2]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = th.cloud;
  [[50, 70], [200, 120], [120, 200]].forEach(([x, y]) => {
    ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.arc(x + 16, y - 6, 16, 0, Math.PI * 2); ctx.arc(x + 34, y, 13, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = th.ground; ctx.fillRect(0, H - 20, W, 20);
  ctx.fillStyle = th.grass; ctx.fillRect(0, H - 25, W, 5);
}

function drawBird(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, timer: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = "#ffd600"; ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(6, -3, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#333"; ctx.beginPath(); ctx.arc(7, -3, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ff5722"; ctx.beginPath(); ctx.moveTo(12, 1); ctx.lineTo(20, 0); ctx.lineTo(12, 4); ctx.fill();
  ctx.fillStyle = "#ffb300";
  const wingY = Math.sin(timer * 0.3) * 3;
  ctx.beginPath(); ctx.ellipse(-5, 4 + wingY, 8, 5, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export default function FlapDash({ onGameOver, hatchDifficulty, hatchNoUndo }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activePet = useActivePet();
  const petFramesRef = useRef<HTMLCanvasElement[] | null>(null);
  const dragonRef = useRef(false);
  dragonRef.current = isDragonFormActive(activePet);
  useEffect(() => { petFramesRef.current = buildPetFrames(activePet?.species); }, [activePet?.species]);
  const trailSkin = useEquippedCosmetic('flap_trail', 'trail');
  const trailRef = useRef<string | null>(null);
  trailRef.current = trailSkin;
  const trailYs = useRef<number[]>([]);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>(hatchDifficulty ?? "normal");
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    birdY: H / 2, vy: 0, birdX: 70, pipes: [] as Pipe[],
    score: 0, over: false, timer: 0, birdAngle: 0
  });

  const difficulty = useDifficulty(score, baseDifficulty);
  const diffRef = useRef(difficulty);
  diffRef.current = difficulty;

  const begin = useCallback(() => {
    s.current = { birdY: H / 2, vy: FLAP, birdX: 70, pipes: [], score: 0, over: false, timer: 0, birdAngle: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); startRef.current = Date.now(); setStarted(true);
  }, []);

  useSpaceStart(begin, !started || gameOver);

  // Idle attract screen: sky + hovering bird before start
  useEffect(() => {
    if (started && !gameOver) return;
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext("2d")!;
    let raf: number; let t = 0;
    const loop = () => {
      t++;
      if (gameOver) { raf = requestAnimationFrame(loop); return; }
      drawBackground(ctx);
      const y = H / 2 - 40 + Math.sin(t * 0.06) * 8;
      drawBird(ctx, 70, y, 0, t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [started, gameOver]);

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const buffs = getDragonBuffs();
    let shield = buffs.hornShield, invuln = 0;
    let level = 0, levelUpAt = -999;

    const flap = () => { if (!st.over) st.vy = FLAP; };
    const onKey = (e: KeyboardEvent) => { if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); flap(); } };
    c.addEventListener("pointerdown", flap);
    window.addEventListener("keydown", onKey);

    const end = () => {
      if (st.over || st.timer < invuln) return;
      if (shield) { shield = false; invuln = st.timer + 70; st.vy = FLAP; st.birdY = Math.min(H - 60, Math.max(60, st.birdY)); navigator.vibrate?.([20, 30, 20]); return; }
      st.over = true; playGameOver(); setGameOver(true);
      if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
    };

    let raf: number;
    const loop = () => {
      const diff = diffRef.current;
      st.timer++;
      const grace = st.timer < 110; // ~1.8s runway: no pipes, no floor/ceiling death
      st.vy += G * buffs.gravityMult; st.birdY += st.vy;
      st.birdAngle = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, st.vy * 0.08));

      const spawnRate = Math.max(40, Math.round(90 / diff.speedMultiplier));
      if (!grace && st.timer % spawnRate === 0) {
        const gapH = Math.max(70, 130 - st.score * 2 - diff.index * 10);
        st.pipes.push({ x: W + 20, gapY: 80 + Math.random() * (H - 200), gapH, passed: false });
      }

      const speed = (2 + st.score * 0.05) * diff.speedMultiplier;
      st.pipes.forEach(p => { p.x -= speed; });
      st.pipes = st.pipes.filter(p => p.x > -60);

      const br = 12;
      st.pipes.forEach(p => {
        if (st.birdX + br > p.x && st.birdX - br < p.x + 40) {
          if (st.birdY - br < p.gapY || st.birdY + br > p.gapY + p.gapH) end();
        }
        if (!p.passed && p.x + 40 < st.birdX) {
          p.passed = true; st.score++; playScore(false); setScore(st.score); emitLiveScore(st.score);
          const nl = levelOf(st.score);
          if (nl > level) { level = nl; levelUpAt = st.timer; navigator.vibrate?.([30, 40, 30]); }
        }
      });

      if (grace) {
        // Soft-bounce off floor/ceiling during the opening runway
        if (st.birdY > H - 30) { st.birdY = H - 30; st.vy = FLAP * 0.8; }
        if (st.birdY < 14) { st.birdY = 14; st.vy = 0; }
      } else if (st.birdY > H - 20 || st.birdY < 10) end();

      const th = themeOf(level);
      drawBackground(ctx, th);
      st.pipes.forEach(p => {
        ctx.fillStyle = th.pipe; ctx.fillRect(p.x, 0, 40, p.gapY);
        ctx.fillStyle = th.lip; ctx.fillRect(p.x - 3, p.gapY - 15, 46, 15);
        ctx.fillStyle = th.pipe; ctx.fillRect(p.x, p.gapY + p.gapH, 40, H - p.gapY - p.gapH);
        ctx.fillStyle = th.lip; ctx.fillRect(p.x - 3, p.gapY + p.gapH, 46, 15);
      });

      trailYs.current.push(st.birdY);
      if (trailYs.current.length > 12) trailYs.current.shift();
      drawFlapTrail(ctx, trailRef.current, st.birdX, trailYs.current, st.timer);
      const blink = st.timer < invuln && Math.floor(st.timer / 5) % 2 === 0;
      if (!blink) {
        if (dragonRef.current) {
          drawMiniDragon(ctx, st.birdX, st.birdY, 40, st.timer, { tilt: st.birdAngle });
        } else if (th.pet && petFramesRef.current) {
          if (level >= 3) {
            ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = "#05d9e8";
            ctx.beginPath(); ctx.arc(st.birdX, st.birdY, 22 + Math.sin(st.timer * 0.2) * 3, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          }
          drawPet(ctx, petFramesRef.current, st.timer, st.birdX, st.birdY, 36, { rotate: st.birdAngle, speed: st.vy < 0 ? 3 : 10 });
        } else drawBird(ctx, st.birdX, st.birdY, st.birdAngle, st.timer);
      }

      const since = st.timer - levelUpAt;
      if (since >= 0 && since < 120) {
        ctx.save(); ctx.globalAlpha = Math.min(1, (120 - since) / 30);
        ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(0, H / 2 - 70, W, 56);
        ctx.fillStyle = "#fff"; ctx.textAlign = "center";
        ctx.font = "bold 20px monospace"; ctx.fillText(`LEVEL ${level + 1}`, W / 2, H / 2 - 46);
        ctx.font = "bold 11px monospace"; ctx.fillText(th.name, W / 2, H / 2 - 26);
        ctx.restore();
      }
      ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.font = "bold 10px monospace";
      ctx.fillText(`LV ${level + 1}`, 8, 20);

      ctx.fillStyle = "#fff"; ctx.font = "bold 28px monospace";
      ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.lineWidth = 3;
      ctx.strokeText(`${st.score}`, W / 2 - 10, 50);
      ctx.fillText(`${st.score}`, W / 2 - 10, 50);
      if (grace && st.timer > 10) {
        ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.font = "bold 16px monospace";
        ctx.strokeText("GET READY!", W / 2 - 55, H / 2 - 40);
        ctx.fillText("GET READY!", W / 2 - 55, H / 2 - 40);
      }
      ctx.fillStyle = diff.level === "insane" ? "#f44" : diff.level === "hard" ? "#f90" : diff.level === "normal" ? "#ff0" : "#4f4";
      ctx.font = "bold 10px monospace";
      ctx.fillText(diff.label.replace(/./u, "").trim(), W - 70, 20);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("pointerdown", flap); window.removeEventListener("keydown", onKey); };
  }, [started, gameOver, onGameOver]);

  if (gameOver) return <GameOverScreen gameId="flap-dash" score={score} statLine={`${score} pipes cleared`} onRestart={begin} skipSave />;

  return (
    <div className="mx-auto w-full max-w-[360px]">
      <div className="relative w-full touch-none select-none" style={{ aspectRatio: `${W}/${H}`, maxHeight: "70vh" }}>
        <canvas ref={canvasRef} width={W} height={H} className="absolute inset-0 h-full w-full rounded-lg border border-border" />
        {!started && !gameOver && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 rounded-b-lg bg-background/80 p-4 text-center backdrop-blur-sm"
          >
            <p className="text-sm text-foreground">Tap or press Space to flap through the pipes</p>
            <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} locked={!!hatchDifficulty} />
            <button onClick={begin} className="min-h-11 rounded-lg bg-primary px-8 py-2 font-display text-primary-foreground shadow-lg">
              START
            </button>
          </motion.div>
        )}
      </div>

      {gameOver && (
        <div className="mt-3">
          <GameOverScreen
            gameId="flap-dash"
            score={score}
            statLine={`${score} pipe${score === 1 ? "" : "s"} cleared`}
            onRestart={begin}
            skipSave
          />
        </div>
      )}
    </div>
  );
}
