import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTeslaInput, isTeslaBrowser } from "@/hooks/use-tesla-input";
import ControlHint from "./ControlHint";
import GameOverScreen from "./GameOverScreen";
import type { GameComponentProps } from "@/pages/GamePage";

const LOCK_TYPES = [
  { name: "Combo Lock", notches: 40, digits: 3, tolerance: 1, color: "hsl(var(--primary))" },
  { name: "TSA Lock", notches: 10, digits: 3, tolerance: 0, color: "hsl(var(--secondary))" },
  { name: "Bank Vault", notches: 60, digits: 4, tolerance: 1, color: "hsl(var(--accent))" },
  { name: "Master Lock", notches: 40, digits: 4, tolerance: 0, color: "hsl(185 100% 50%)" },
  { name: "Digital Safe", notches: 100, digits: 5, tolerance: 1, color: "hsl(320 100% 60%)" },
];

const REWARDS = ["🏆", "💎", "⭐", "🎁", "🔑", "👑", "🎖️", "🌟", "💰", "🎯"];

export default function PickLockGame({ gameId, onGameOver }: GameComponentProps) {
  const [level, setLevel] = useState(0);
  const [combo, setCombo] = useState<number[]>([]);
  const [currentDigit, setCurrentDigit] = useState(0);
  const [dialAngle, setDialAngle] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1); // 1 = CW, -1 = CCW
  const [confirmed, setConfirmed] = useState<number[]>([]);
  const [shaking, setShaking] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(3);
  const [reward, setReward] = useState("");
  const [started, setStarted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startTime = useRef(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const lock = LOCK_TYPES[level % LOCK_TYPES.length];
  const degreesPerNotch = 360 / lock.notches;

  // Generate combo
  useEffect(() => {
    const c: number[] = [];
    for (let i = 0; i < lock.digits; i++) {
      c.push(Math.floor(Math.random() * lock.notches));
    }
    setCombo(c);
    setCurrentDigit(0);
    setConfirmed([]);
    setDialAngle(0);
    setDirection(1);
    setUnlocked(false);
  }, [level, lock.digits, lock.notches]);

  // Timer
  useEffect(() => {
    if (!started || gameOver) return;
    startTime.current = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - startTime.current), 100);
    return () => clearInterval(id);
  }, [started, gameOver]);

  const currentNotch = Math.round(((dialAngle % 360 + 360) % 360) / degreesPerNotch) % lock.notches;

  const scrollDial = useCallback((dir: number) => {
    if (unlocked || gameOver) return;
    if (!started) setStarted(true);
    setDialAngle(a => a + dir * degreesPerNotch * 0.5);
  }, [unlocked, gameOver, started, degreesPerNotch]);

  const confirmNumber = useCallback(() => {
    if (unlocked || gameOver || combo.length === 0) return;
    const target = combo[currentDigit];
    const diff = Math.min(
      Math.abs(currentNotch - target),
      lock.notches - Math.abs(currentNotch - target)
    );

    if (diff <= lock.tolerance) {
      const newConfirmed = [...confirmed, currentNotch];
      setConfirmed(newConfirmed);

      if (newConfirmed.length === combo.length) {
        // Unlocked!
        const timeBonus = Math.max(0, 1000 - Math.floor(elapsed / 100));
        const levelScore = (level + 1) * 100 + timeBonus;
        const newScore = score + levelScore;
        setScore(newScore);
        setUnlocked(true);
        setReward(REWARDS[level % REWARDS.length]);

        setTimeout(() => {
          setLevel(l => l + 1);
        }, 2000);
      } else {
        setCurrentDigit(d => d + 1);
        setDirection(d => (d === 1 ? -1 : 1) as 1 | -1);
      }
    } else {
      // Wrong number
      setShaking(true);
      setTimeout(() => setShaking(false), 500);
      setAttempts(a => {
        const next = a - 1;
        if (next <= 0) {
          setGameOver(true);
          onGameOver(score, Math.floor(elapsed / 1000));
        }
        return next;
      });
    }
  }, [unlocked, gameOver, combo, currentDigit, currentNotch, lock.tolerance, lock.notches, confirmed, level, score, elapsed, onGameOver]);

  // Keyboard controls
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a") scrollDial(-1);
      if (e.key === "ArrowRight" || e.key === "d") scrollDial(1);
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); confirmNumber(); }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [scrollDial, confirmNumber]);

  // Tesla input
  useTeslaInput({
    onUp: () => scrollDial(-1),
    onDown: () => scrollDial(1),
    onLeft: () => scrollDial(-1),
    onRight: () => scrollDial(1),
    onConfirm: confirmNumber,
  }, started && !gameOver);

  // Canvas drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = Math.min(canvas.parentElement?.clientWidth ?? 300, 300);
    canvas.width = size * 2;
    canvas.height = size * 2;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.scale(2, 2);

    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.4;

    // Clear
    ctx.clearRect(0, 0, size, size);

    // Outer ring
    ctx.beginPath();
    ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
    ctx.strokeStyle = lock.color;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner ring
    ctx.beginPath();
    ctx.arc(cx, cy, r - 15, 0, Math.PI * 2);
    ctx.strokeStyle = "hsl(var(--muted-foreground) / 0.2)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Notches
    for (let i = 0; i < lock.notches; i++) {
      const angle = (i * degreesPerNotch - 90 + dialAngle) * (Math.PI / 180);
      const isMajor = i % 5 === 0;
      const innerR = r - (isMajor ? 12 : 6);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
      ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
      ctx.strokeStyle = "hsl(var(--foreground) / 0.5)";
      ctx.lineWidth = isMajor ? 2 : 1;
      ctx.stroke();

      // Numbers on major notches
      if (isMajor) {
        ctx.fillStyle = "hsl(var(--foreground) / 0.7)";
        ctx.font = "bold 10px monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const textR = r - 20;
        ctx.fillText(
          String(i),
          cx + Math.cos(angle) * textR,
          cy + Math.sin(angle) * textR
        );
      }
    }

    // Pointer at top
    ctx.beginPath();
    ctx.moveTo(cx, cy - r - 12);
    ctx.lineTo(cx - 6, cy - r - 22);
    ctx.lineTo(cx + 6, cy - r - 22);
    ctx.closePath();
    ctx.fillStyle = lock.color;
    ctx.fill();

    // Center display
    ctx.fillStyle = "hsl(var(--foreground))";
    ctx.font = "bold 28px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(currentNotch), cx, cy);

    // Direction arrow
    ctx.fillStyle = "hsl(var(--muted-foreground) / 0.5)";
    ctx.font = "16px sans-serif";
    ctx.fillText(direction === 1 ? "↻" : "↺", cx, cy + 22);
  }, [dialAngle, currentNotch, lock, degreesPerNotch, direction]);

  if (gameOver) {
    return (
      <GameOverScreen
        score={score}
        title="Lock Jammed!"
        subtitle={`You cracked ${level} lock${level !== 1 ? "s" : ""}!`}
        onRestart={() => {
          setLevel(0);
          setScore(0);
          setAttempts(3);
          setGameOver(false);
          setStarted(false);
          setElapsed(0);
        }}
      />
    );
  }

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center gap-4 select-none">
      <ControlHint
        controls="← → to turn dial · SPACE to confirm"
        teslaControls="SCROLL to turn · PRESS to confirm"
      />

      {/* HUD */}
      <div className="flex items-center gap-6 text-xs font-display tracking-wider text-muted-foreground">
        <span>LEVEL {level + 1}</span>
        <span className="text-primary font-bold">{score} PTS</span>
        <span>❤️ {attempts}</span>
        <span>{(elapsed / 1000).toFixed(1)}s</span>
      </div>

      {/* Lock name */}
      <div className="text-sm font-display tracking-widest" style={{ color: lock.color }}>
        {lock.name}
      </div>

      {/* Combo display */}
      <div className="flex gap-2">
        {combo.map((num, i) => (
          <div
            key={i}
            className={`w-10 h-10 rounded-lg border-2 flex items-center justify-center font-mono text-lg font-bold transition-all ${
              i < confirmed.length
                ? "border-neon-green bg-neon-green/10 text-neon-green"
                : i === currentDigit
                ? "border-primary bg-primary/10 text-primary animate-pulse"
                : "border-muted-foreground/20 text-muted-foreground/30"
            }`}
          >
            {i < confirmed.length ? confirmed[i] : i === currentDigit ? "?" : "•"}
          </div>
        ))}
      </div>

      {/* Dial */}
      <motion.div
        animate={shaking ? { x: [-4, 4, -4, 4, 0] } : {}}
        transition={{ duration: 0.3 }}
        className="relative"
      >
        <canvas ref={canvasRef} className="cursor-grab active:cursor-grabbing" />
      </motion.div>

      {/* Direction hint */}
      <p className="text-[10px] text-muted-foreground font-display tracking-wider">
        Turn {direction === 1 ? "CLOCKWISE →" : "← COUNTER-CLOCKWISE"} to digit #{currentDigit + 1}
      </p>

      {/* Unlocked animation */}
      <AnimatePresence>
        {unlocked && (
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="absolute inset-0 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm z-30"
          >
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: [0, 1.5, 1] }}
              transition={{ duration: 0.6 }}
              className="text-7xl"
            >
              {reward}
            </motion.span>
            <p className="mt-4 font-display text-xl tracking-wider text-neon-green">UNLOCKED!</p>
            <p className="text-sm text-muted-foreground mt-1">+{(level + 1) * 100} points</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Touch controls for non-Tesla mobile */}
      {!isTeslaBrowser() && (
        <div className="flex gap-4 mt-2">
          <button
            onPointerDown={() => scrollDial(-1)}
            className="w-14 h-14 rounded-full border border-primary/30 flex items-center justify-center text-2xl text-primary active:bg-primary/10"
          >
            ↺
          </button>
          <button
            onPointerDown={confirmNumber}
            className="w-14 h-14 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center text-sm font-display tracking-wider text-primary active:bg-primary/30"
          >
            SET
          </button>
          <button
            onPointerDown={() => scrollDial(1)}
            className="w-14 h-14 rounded-full border border-primary/30 flex items-center justify-center text-2xl text-primary active:bg-primary/10"
          >
            ↻
          </button>
        </div>
      )}
    </div>
  );
}
