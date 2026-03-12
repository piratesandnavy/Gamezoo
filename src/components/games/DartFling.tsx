import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 350, H = 400, G = 0.12;

interface Dart { x: number; y: number; vx: number; vy: number; stuck: boolean }
interface Ring { x: number; y: number; r: number; pts: number; color: string }

export default function DartFling({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    dart: null as Dart | null, score: 0, round: 0, maxRounds: 10, over: false,
    dragging: false, sx: 0, sy: 0, mx: 0, my: 0,
    boardX: W / 2, boardY: 100, boardR: 60, sway: 0
  });

  const reset = () => {
    s.current = { dart: null, score: 0, round: 0, maxRounds: 10, over: false, dragging: false, sx: 0, sy: 0, mx: 0, my: 0, boardX: W / 2, boardY: 100, boardR: 60, sway: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  const nextRound = () => {
    const st = s.current;
    st.round++;
    if (st.round >= st.maxRounds) {
      st.over = true; playGameOver(); setGameOver(true); setScore(st.score);
      if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      return;
    }
    st.dart = null;
    st.boardX = 80 + Math.random() * (W - 160);
    st.boardY = 60 + Math.random() * 60;
    st.sway = st.round > 3 ? (0.3 + st.round * 0.1) : 0;
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();
    nextRound(); st.round = 0;

    const onDown = (e: MouseEvent) => {
      if (st.dart) return;
      const r = rect(); st.sx = st.mx = (e.clientX - r.left) * (W / r.width); st.sy = st.my = (e.clientY - r.top) * (H / r.height);
      if (st.sy > H - 120) st.dragging = true;
    };
    const onMove = (e: MouseEvent) => { if (!st.dragging) return; const r = rect(); st.mx = (e.clientX - r.left) * (W / r.width); st.my = (e.clientY - r.top) * (H / r.height); };
    const onUp = () => {
      if (!st.dragging) return; st.dragging = false;
      st.dart = { x: W / 2, y: H - 80, vx: (st.mx - st.sx) * 0.06, vy: (st.my - st.sy) * 0.1, stuck: false };
    };
    c.addEventListener("mousedown", onDown); c.addEventListener("mousemove", onMove); c.addEventListener("mouseup", onUp);

    let raf: number; let t = 0;
    const rings: Ring[] = [
      { x: 0, y: 0, r: 10, pts: 200, color: "#f44336" },
      { x: 0, y: 0, r: 25, pts: 100, color: "#fff" },
      { x: 0, y: 0, r: 40, pts: 50, color: "#f44336" },
      { x: 0, y: 0, r: 55, pts: 25, color: "#fff" },
      { x: 0, y: 0, r: 65, pts: 10, color: "#2196f3" },
    ];

    const loop = () => {
      t++;
      const bx = st.boardX + Math.sin(t * 0.02) * st.sway * 50;

      ctx.fillStyle = "#2d2d2d"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#4e342e"; ctx.fillRect(0, H - 30, W, 30);

      // dartboard
      for (let i = rings.length - 1; i >= 0; i--) {
        ctx.fillStyle = rings[i].color; ctx.beginPath();
        ctx.arc(bx, st.boardY, rings[i].r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#333"; ctx.lineWidth = 1; ctx.stroke();
      }
      // bullseye dot
      ctx.fillStyle = "#ffd600"; ctx.beginPath(); ctx.arc(bx, st.boardY, 4, 0, Math.PI * 2); ctx.fill();

      // dart physics
      if (st.dart && !st.dart.stuck) {
        st.dart.vy += G; st.dart.x += st.dart.vx; st.dart.y += st.dart.vy;
        const dist = Math.hypot(st.dart.x - bx, st.dart.y - st.boardY);
        // hit board
        if (dist < rings[rings.length - 1].r + 5 && st.dart.y < st.boardY + rings[rings.length - 1].r) {
          st.dart.stuck = true;
          let pts = 0;
          for (const ring of rings) { if (dist <= ring.r) { pts = ring.pts; break; } }
          st.score += pts; playScore(); setScore(st.score);
          setTimeout(() => nextRound(), 500);
        }
        if (st.dart.y > H + 20 || st.dart.x < -20 || st.dart.x > W + 20) {
          st.dart.stuck = true;
          setTimeout(() => nextRound(), 300);
        }
      }

      // draw dart
      if (st.dart) {
        ctx.save(); ctx.translate(st.dart.x, st.dart.y);
        const angle = Math.atan2(st.dart.vy, st.dart.vx);
        ctx.rotate(angle);
        ctx.fillStyle = "#ccc"; ctx.fillRect(-2, -1, 18, 2);
        ctx.fillStyle = "#f44336"; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(12, -4); ctx.lineTo(12, 4); ctx.fill();
        ctx.fillStyle = "#4caf50"; ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(4, -5); ctx.lineTo(4, 5); ctx.fill();
        ctx.restore();
      }

      if (st.dragging) {
        ctx.strokeStyle = "rgba(255,255,255,0.3)"; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(st.sx, st.sy); ctx.lineTo(st.mx, st.my); ctx.stroke(); ctx.setLineDash([]);
      }

      if (!st.dart && !st.over) {
        ctx.font = "22px sans-serif"; ctx.fillText("🎯", W / 2 - 11, H - 55);
        ctx.fillStyle = "#999"; ctx.font = "11px monospace"; ctx.fillText("drag to throw", W / 2 - 40, H - 35);
      }

      ctx.fillStyle = "#fff"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 22);
      ctx.fillText(`${st.round + 1}/${st.maxRounds}`, W - 55, 22);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mousemove", onMove); c.removeEventListener("mouseup", onUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[438px] aspect-[7/8]" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Drag to fling darts at the board! Aim for bullseye! 🎯</p>
          <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">START</button>
        </motion.div>
      )}
      {gameOver && (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center space-y-2">
          <p className="font-display text-lg text-foreground">Score: {score}</p>
          <button onClick={reset} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">PLAY AGAIN</button>
        </motion.div>
      )}
    </div>
  );
}
