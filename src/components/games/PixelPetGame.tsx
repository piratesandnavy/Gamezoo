import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import GameOverScreen from "./GameOverScreen";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useScreenShake } from "@/hooks/use-screen-shake";
import type { GameComponentProps } from "@/pages/GamePage";

/* ── Constants ── */
const CANVAS_W = 320;
const CANVAS_H = 240;
const PX = 4;
const TICK_MS = 3000;
const STAGES = ["EGG", "BABY", "CHILD", "TEEN", "ADULT", "GHOST"] as const;

const MESSAGES = {
  neutral: ["Just chillin'...", "Pixel perfect life", "What's up?", "Beep boop!", "Living the dream", "Vibing in 8-bit"],
  hungry: ["FEED ME PLZ", "So hungry...", "My pixels are fading!", "Food? Food!", "Starving here!"],
  happy: ["This is awesome!", "Best day ever!", "I'm so happy!", "Life is good!", "*happy pixels*"],
  bored: ["So bored...", "Entertain me!", "Zzz...", "Do something!", "Pixels falling asleep"],
  dirty: ["This is gross!", "Clean me NOW!", "Ewww!", "I demand sanitation!", "Health hazard!"],
};

/* ── Pixel drawing helpers ── */
function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x * PX, y * PX, PX, PX);
}

function drawEgg(ctx: CanvasRenderingContext2D, bx: number, by: number, frame: number) {
  const wobble = Math.sin(frame * 0.1) * 2;
  const x = Math.floor(bx / PX) + wobble;
  const y = Math.floor(by / PX);
  const egg = [[2,0],[3,0],[4,0],[5,0],[1,1],[2,1],[3,1],[4,1],[5,1],[6,1],[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2],[7,2],[0,3],[1,3],[2,3],[3,3],[4,3],[5,3],[6,3],[7,3],[0,4],[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[1,5],[2,5],[3,5],[4,5],[5,5],[6,5],[2,6],[3,6],[4,6],[5,6]];
  egg.forEach(([a,b]) => px(ctx, x+a, y+b, "#ecf0f1"));
  px(ctx, x+2, y+2, "#e74c3c");
  px(ctx, x+5, y+3, "#e74c3c");
}

function drawBaby(ctx: CanvasRenderingContext2D, bx: number, by: number, frame: number, bounce: number, mood: string) {
  const x = Math.floor(bx / PX), y = Math.floor(by / PX) + Math.floor(bounce);
  [[2,2],[3,2],[4,2],[5,2],[1,3],[2,3],[3,3],[4,3],[5,3],[6,3],[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[2,5],[3,5],[4,5],[5,5]].forEach(([a,b]) => px(ctx, x+a, y+b, "#3498db"));
  const blink = Math.sin(frame * 0.05) < -0.9;
  if (!blink) { px(ctx, x+2, y+3, "#000"); px(ctx, x+5, y+3, "#000"); }
  if (mood === "happy") { px(ctx, x+2, y+4, "#000"); px(ctx, x+3, y+5, "#000"); px(ctx, x+4, y+5, "#000"); px(ctx, x+5, y+4, "#000"); }
}

function drawChild(ctx: CanvasRenderingContext2D, bx: number, by: number, _f: number, bounce: number) {
  const x = Math.floor(bx / PX), y = Math.floor(by / PX) + Math.floor(bounce);
  [[2,1],[3,1],[4,1],[5,1],[6,1],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2],[7,2],[1,3],[2,3],[3,3],[4,3],[5,3],[6,3],[7,3],[1,4],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[2,5],[3,5],[4,5],[5,5],[6,5],[2,6],[3,6],[5,6],[6,6]].forEach(([a,b]) => px(ctx, x+a, y+b, "#9b59b6"));
  px(ctx, x+3, y+3, "#000"); px(ctx, x+5, y+3, "#000"); px(ctx, x+4, y+0, "#e74c3c");
}

function drawTeen(ctx: CanvasRenderingContext2D, bx: number, by: number, _f: number, bounce: number) {
  const x = Math.floor(bx / PX), y = Math.floor(by / PX) + Math.floor(bounce);
  [[3,2],[4,2],[5,2],[6,2],[2,3],[3,3],[4,3],[5,3],[6,3],[7,3],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[2,5],[3,5],[4,5],[5,5],[6,5],[7,5],[3,6],[4,6],[5,6],[6,6],[3,7],[4,7],[6,7],[7,7]].forEach(([a,b]) => px(ctx, x+a, y+b, "#e67e22"));
  px(ctx, x+2, y+1, "#000"); px(ctx, x+4, y+0, "#000"); px(ctx, x+6, y+1, "#000");
  px(ctx, x+3, y+4, "#000"); px(ctx, x+6, y+4, "#000");
}

function drawAdult(ctx: CanvasRenderingContext2D, bx: number, by: number, _f: number, bounce: number) {
  const x = Math.floor(bx / PX), y = Math.floor(by / PX) + Math.floor(bounce);
  [[4,1],[5,1],[3,2],[4,2],[5,2],[6,2],[2,3],[3,3],[4,3],[5,3],[6,3],[7,3],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[2,5],[3,5],[4,5],[5,5],[6,5],[7,5],[3,6],[4,6],[5,6],[6,6],[3,7],[4,7],[6,7],[7,7]].forEach(([a,b]) => px(ctx, x+a, y+b, "#f39c12"));
  [2,4,6,8].forEach(cx => px(ctx, x+cx, y+0, "#ffd700"));
  px(ctx, x+3, y+4, "#000"); px(ctx, x+6, y+4, "#000");
}

function drawGhost(ctx: CanvasRenderingContext2D, bx: number, by: number, frame: number) {
  const x = Math.floor(bx / PX), y = Math.floor(by / PX) + Math.sin(frame * 0.05) * 2;
  [[3,1],[4,1],[5,1],[6,1],[2,2],[3,2],[4,2],[5,2],[6,2],[7,2],[2,3],[3,3],[4,3],[5,3],[6,3],[7,3],[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[2,5],[3,5],[5,5],[6,5],[2,6],[7,6]].forEach(([a,b]) => px(ctx, x+a, y+b, "#95a5a6"));
  [[3,3],[4,2],[4,4],[6,3],[5,2],[5,4]].forEach(([a,b]) => px(ctx, x+a, y+b, "#000"));
}

function drawPoop(ctx: CanvasRenderingContext2D, bx: number, by: number) {
  const x = Math.floor(bx / PX), y = Math.floor(by / PX);
  [[1,0],[2,0],[0,1],[1,1],[2,1],[3,1],[0,2],[1,2],[2,2],[3,2]].forEach(([a,b]) => px(ctx, x+a, y+b, "#6d4c41"));
}

function pickMessage(hunger: number, fun: number, poop: number): string {
  let arr: string[];
  if (poop >= 3) arr = MESSAGES.dirty;
  else if (hunger <= 20) arr = MESSAGES.hungry;
  else if (fun <= 20) arr = MESSAGES.bored;
  else if (hunger >= 80 && fun >= 80) arr = MESSAGES.happy;
  else arr = MESSAGES.neutral;
  return arr[Math.floor(Math.random() * arr.length)];
}

function getMood(hunger: number, fun: number, poop: number) {
  if (poop >= 3) return "dirty";
  if (hunger <= 20) return "hungry";
  if (fun <= 20) return "bored";
  if (hunger >= 80 && fun >= 80) return "happy";
  return "neutral";
}

/* ── Component ── */
export default function PixelPetGame({ gameId, onGameOver }: GameComponentProps) {
  const [phase, setPhase] = useState<"start" | "play" | "over">("start");
  const [finalScore, setFinalScore] = useState(0);
  const [duration, setDuration] = useState(0);
  const { shakeClass, triggerShake } = useScreenShake();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startTime = useRef(0);

  // All game state in a ref for the rAF loop
  const pet = useRef({
    hunger: 50, fun: 50, poop: 0, age: 0, stage: 0,
    x: 160, y: 140, animFrame: 0, bounceOffset: 0,
    mood: "neutral", message: "Pixel perfect life",
    msgTimer: 0, dead: false,
  });

  // Expose reactive stats for the UI
  const [stats, setStats] = useState({ hunger: 50, fun: 50, age: 0, stage: 0, poop: 0, message: "" });

  const startGame = useCallback(() => {
    pet.current = { hunger: 50, fun: 50, poop: 0, age: 0, stage: 0, x: 160, y: 140, animFrame: 0, bounceOffset: 0, mood: "neutral", message: "Pixel perfect life", msgTimer: 0, dead: false };
    startTime.current = Date.now();
    setPhase("play");
  }, []);

  useSpaceStart(startGame, phase === "start" || phase === "over");

  const endGame = useCallback(() => {
    const dur = Math.floor((Date.now() - startTime.current) / 1000);
    const score = pet.current.age;
    setFinalScore(score);
    setDuration(dur);
    setPhase("over");
    onGameOver(score, dur);
  }, [onGameOver]);

  // Game tick (every 3s)
  useEffect(() => {
    if (phase !== "play") return;
    const id = setInterval(() => {
      const p = pet.current;
      if (p.dead) return;

      p.hunger = Math.max(0, p.hunger - 2);
      p.fun = Math.max(0, p.fun - 1);
      if (Math.random() < 0.15) p.poop = Math.min(5, p.poop + 1);

      p.age++;
      if (p.age === 30 && p.stage === 0) p.stage = 1;
      if (p.age === 90 && p.stage === 1) p.stage = 2;
      if (p.age === 180 && p.stage === 2) p.stage = 3;
      if (p.age === 300 && p.stage === 3) p.stage = 4;

      if ((p.hunger <= 0 || p.poop >= 5) && p.stage > 0 && Math.random() < 0.1) {
        p.stage = 5;
        p.dead = true;
        p.message = "I'm a ghost now...";
        triggerShake("heavy");
        // defer endGame so state updates
        setTimeout(() => endGame(), 1500);
      }

      p.msgTimer++;
      if (p.msgTimer >= 10) { p.message = pickMessage(p.hunger, p.fun, p.poop); p.msgTimer = 0; }
      p.mood = getMood(p.hunger, p.fun, p.poop);

      setStats({ hunger: p.hunger, fun: p.fun, age: p.age, stage: p.stage, poop: p.poop, message: p.message });
    }, TICK_MS);
    return () => clearInterval(id);
  }, [phase, endGame, triggerShake]);

  // Render loop
  useEffect(() => {
    if (phase !== "play") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    let raf: number;

    const draw = () => {
      const p = pet.current;
      ctx.fillStyle = "#8bc34a";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.fillStyle = "#000";
      ctx.font = "8px monospace";
      ctx.fillText(p.message, 10, 15);

      for (let i = 0; i < p.poop; i++) drawPoop(ctx, 30 + i * 40, 200);

      p.animFrame++;
      p.bounceOffset = Math.sin(p.animFrame * 0.1) * 2;

      if (p.stage === 5) drawGhost(ctx, p.x, p.y, p.animFrame);
      else if (p.stage === 0) drawEgg(ctx, p.x, p.y, p.animFrame);
      else if (p.stage === 1) drawBaby(ctx, p.x, p.y, p.animFrame, p.bounceOffset, p.mood);
      else if (p.stage === 2) drawChild(ctx, p.x, p.y, p.animFrame, p.bounceOffset);
      else if (p.stage === 3) drawTeen(ctx, p.x, p.y, p.animFrame, p.bounceOffset);
      else if (p.stage === 4) drawAdult(ctx, p.x, p.y, p.animFrame, p.bounceOffset);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // Actions
  const feed = () => {
    const p = pet.current;
    if (p.dead) return;
    p.hunger = Math.min(100, p.hunger + 30);
    if (Math.random() < 0.4) p.poop = Math.min(5, p.poop + 1);
    p.message = "Nom nom nom!";
    setTimeout(() => { p.message = pickMessage(p.hunger, p.fun, p.poop); }, 2000);
    setStats(s => ({ ...s, hunger: p.hunger, poop: p.poop, message: p.message }));
  };

  const play_ = () => {
    const p = pet.current;
    if (p.dead) return;
    p.fun = Math.min(100, p.fun + 35);
    p.hunger = Math.max(0, p.hunger - 5);
    p.message = "Wheee! Fun!";
    setTimeout(() => { p.message = pickMessage(p.hunger, p.fun, p.poop); }, 2000);
    setStats(s => ({ ...s, fun: p.fun, hunger: p.hunger, message: p.message }));
  };

  const clean = () => {
    const p = pet.current;
    if (p.poop > 0) {
      p.poop = 0;
      p.fun = Math.min(100, p.fun + 10);
      p.message = "So fresh!";
    } else {
      p.message = "Already clean!";
    }
    setTimeout(() => { p.message = pickMessage(p.hunger, p.fun, p.poop); }, 2000);
    setStats(s => ({ ...s, poop: p.poop, fun: p.fun, message: p.message }));
  };

  /* ── Start Screen ── */
  if (phase === "start") {
    return (
      <div className="flex flex-col items-center justify-center gap-6 py-12">
        <motion.div className="text-[11rem] leading-none" animate={{ y: [0, -12, 0] }} transition={{ repeat: Infinity, duration: 2 }}>
          🐾
        </motion.div>
        <h1 className="text-4xl font-extrabold text-foreground tracking-tight">Pixel Pet</h1>
        <p className="text-muted-foreground text-sm">Raise a pixel pet through 5 life stages</p>
        <p className="text-xs text-primary/70">Earn points and gems</p>
        <Button size="lg" onClick={startGame} className="mt-2 text-lg px-8">
          Start Game
        </Button>
        <p className="text-xs text-muted-foreground">or press SPACE</p>
      </div>
    );
  }

  /* ── Game Over ── */
  if (phase === "over") {
    return <GameOverScreen gameId={gameId} score={finalScore} durationSeconds={duration} onRestart={startGame} skipSave />;
  }

  /* ── Gameplay ── */
  return (
    <div className={`flex flex-col items-center gap-4 ${shakeClass}`}>
      {/* LCD Canvas */}
      <div className="rounded-xl bg-[#2c3e50] p-3 shadow-inner">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="block rounded-lg border-[3px] border-black/80"
          style={{ imageRendering: "pixelated", background: "#8bc34a" }}
        />
      </div>

      {/* Stats */}
      <div className="w-full max-w-[320px] space-y-2 rounded-lg bg-card/60 p-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="w-16 text-muted-foreground">Hunger</span>
          <Progress value={stats.hunger} className="h-2 flex-1 [&>div]:bg-gradient-to-r [&>div]:from-red-500 [&>div]:to-orange-400" />
        </div>
        <div className="flex items-center gap-2">
          <span className="w-16 text-muted-foreground">Fun</span>
          <Progress value={stats.fun} className="h-2 flex-1 [&>div]:bg-gradient-to-r [&>div]:from-purple-500 [&>div]:to-pink-500" />
        </div>
        <div className="flex justify-between text-muted-foreground">
          <span>Age: {stats.age}</span>
          <span>Stage: {STAGES[stats.stage]}</span>
          <span>💩 ×{stats.poop}</span>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-3 gap-3 w-full max-w-[320px]">
        <Button variant="outline" onClick={feed} className="flex flex-col gap-0.5 h-auto py-3">
          <span className="text-2xl">🍕</span>
          <span className="text-[10px] uppercase tracking-wider">Feed</span>
        </Button>
        <Button variant="outline" onClick={play_} className="flex flex-col gap-0.5 h-auto py-3">
          <span className="text-2xl">🎮</span>
          <span className="text-[10px] uppercase tracking-wider">Play</span>
        </Button>
        <Button variant="outline" onClick={clean} className="flex flex-col gap-0.5 h-auto py-3">
          <span className="text-2xl">🧹</span>
          <span className="text-[10px] uppercase tracking-wider">Clean</span>
        </Button>
      </div>
    </div>
  );
}
