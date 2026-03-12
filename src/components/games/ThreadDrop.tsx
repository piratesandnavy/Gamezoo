import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playBounce, playGameOver, playHit, playLevelUp, playScore } from "@/lib/game-sounds";

const W = 350, H = 400;

interface Thread { x1: number; y1: number; x2: number; y2: number; cut: boolean; color: string }
interface Ball { x: number; y: number; vy: number; vx: number; r: number }
interface Bucket { x: number; y: number; w: number; color: string; points: number }

function makeLevel(lvl: number): { threads: Thread[]; ball: Ball; buckets: Bucket[] } {
  const bx = 80 + Math.random() * (W - 160);
  const colors = ["#e57373", "#64b5f6", "#81c784", "#ffb74d"];
  const threadCount = 3 + Math.min(lvl, 3);
  const threads: Thread[] = Array.from({ length: threadCount }, (_, i) => {
    const horiz = Math.random() < 0.5;
    return {
      x1: horiz ? 20 + Math.random() * 60 : bx - 10 + Math.random() * 20,
      y1: 50 + i * (250 / threadCount) + Math.random() * 20,
      x2: horiz ? W - 20 - Math.random() * 60 : bx + Math.random() * 20,
      y2: 50 + i * (250 / threadCount) + (horiz ? Math.random() * 10 - 5 : 80 + Math.random() * 30),
      cut: false, color: colors[i % colors.length]
    };
  });
  const buckets: Bucket[] = [
    { x: 40, y: H - 45, w: 60, color: "#ffd600", points: 100 },
    { x: W / 2 - 30, y: H - 45, w: 60, color: "#4caf50", points: 200 },
    { x: W - 100, y: H - 45, w: 60, color: "#ff5252", points: 150 },
  ];
  return { threads, ball: { x: bx, y: 30, vy: 0, vx: 0, r: 12 }, buckets };
}

export default function ThreadDrop({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({ ...makeLevel(0), level: 0, score: 0, over: false, falling: false, mouseDown: false, mx: 0, my: 0, pmx: 0, pmy: 0 });

  const reset = () => {
    s.current = { ...makeLevel(0), level: 0, score: 0, over: false, falling: false, mouseDown: false, mx: 0, my: 0, pmx: 0, pmy: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();

    const onDown = (e: MouseEvent) => { st.mouseDown = true; const r = rect(); st.mx = st.pmx = (e.clientX - r.left) * (W / r.width); st.my = st.pmy = (e.clientY - r.top) * (H / r.height); };
    const onMove = (e: MouseEvent) => { const r = rect(); st.pmx = st.mx; st.pmy = st.my; st.mx = (e.clientX - r.left) * (W / r.width); st.my = (e.clientY - r.top) * (H / r.height); };
    const onUp = () => { st.mouseDown = false; };
    c.addEventListener("mousedown", onDown); c.addEventListener("mousemove", onMove); c.addEventListener("mouseup", onUp);

    let raf: number;
    const loop = () => {
      // cut threads by swiping
      if (st.mouseDown && Math.hypot(st.mx - st.pmx, st.my - st.pmy) > 2) {
        st.threads.forEach(t => {
          if (t.cut) return;
          for (let f = 0; f <= 8; f++) {
            const frac = f / 8;
            const px = t.x1 + (t.x2 - t.x1) * frac;
            const py = t.y1 + (t.y2 - t.y1) * frac;
            if (Math.hypot(st.mx - px, st.my - py) < 14) { t.cut = true; break; }
          }
        });
      }

      // ball physics: sits on top uncut thread or falls
      const activeThreads = st.threads.filter(t => !t.cut);
      let resting = false;
      if (!st.falling) {
        // check if ball is above any uncut thread
        for (const t of activeThreads) {
          const minY = Math.min(t.y1, t.y2);
          const maxY = Math.max(t.y1, t.y2);
          const minX = Math.min(t.x1, t.x2);
          const maxX = Math.max(t.x1, t.x2);
          if (st.ball.x >= minX - st.ball.r && st.ball.x <= maxX + st.ball.r) {
            const frac = Math.max(0, Math.min(1, (st.ball.x - t.x1) / ((t.x2 - t.x1) || 1)));
            const threadY = t.y1 + (t.y2 - t.y1) * frac;
            if (st.ball.y + st.ball.r >= threadY - 4 && st.ball.y + st.ball.r <= threadY + 20) {
              resting = true;
              st.ball.y = threadY - st.ball.r;
              st.ball.vy = 0;
              // slide along thread slope
              const slope = (t.y2 - t.y1) / ((t.x2 - t.x1) || 1);
              st.ball.vx += slope * 0.05;
              st.ball.vx *= 0.95;
              st.ball.x += st.ball.vx;
              break;
            }
          }
        }
        if (!resting) st.falling = true;
      }

      if (st.falling || !resting) {
        st.ball.vy += 0.2;
        st.ball.y += st.ball.vy;
        st.ball.x += st.ball.vx;
        // bounce off walls
        if (st.ball.x < st.ball.r) { st.ball.x = st.ball.r; st.ball.vx = Math.abs(st.ball.vx) * 0.6; }
        if (st.ball.x > W - st.ball.r) { st.ball.x = W - st.ball.r; st.ball.vx = -Math.abs(st.ball.vx) * 0.6; }

        // land on thread below
        for (const t of activeThreads) {
          const frac = Math.max(0, Math.min(1, (st.ball.x - t.x1) / ((t.x2 - t.x1) || 1)));
          const threadY = t.y1 + (t.y2 - t.y1) * frac;
          if (st.ball.x >= Math.min(t.x1, t.x2) - st.ball.r && st.ball.x <= Math.max(t.x1, t.x2) + st.ball.r &&
              st.ball.y + st.ball.r >= threadY && st.ball.y + st.ball.r <= threadY + st.ball.vy + 5 && st.ball.vy > 0) {
            st.ball.y = threadY - st.ball.r;
            st.ball.vy = 0; st.falling = false; break;
          }
        }
      }

      // check buckets
      st.buckets.forEach(b => {
        if (st.ball.x > b.x && st.ball.x < b.x + b.w && st.ball.y + st.ball.r > b.y) {
          st.score += b.points; playScore(); setScore(st.score);
          playLevelUp(); st.level++;
          if (st.level >= 6) {
            st.over = true; playGameOver(); setGameOver(true);
            if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          } else {
            const nl = makeLevel(st.level);
            Object.assign(st, nl, { falling: false });
          }
        }
      });

      // fell off
      if (st.ball.y > H + 30 && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      // draw
      ctx.fillStyle = "#e8e0d0"; ctx.fillRect(0, 0, W, H);
      // threads
      st.threads.forEach(t => {
        if (t.cut) return;
        ctx.strokeStyle = t.color; ctx.lineWidth = 4; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(t.x1, t.y1); ctx.lineTo(t.x2, t.y2); ctx.stroke();
      });
      // buckets
      st.buckets.forEach(b => {
        ctx.fillStyle = b.color; ctx.fillRect(b.x, b.y, b.w, 30);
        ctx.fillStyle = "#333"; ctx.font = "bold 11px monospace"; ctx.fillText(`${b.points}`, b.x + b.w / 2 - 12, b.y + 20);
      });
      // ball
      ctx.fillStyle = "#42a5f5"; ctx.beginPath(); ctx.arc(st.ball.x, st.ball.y, st.ball.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "10px sans-serif"; ctx.fillText("●", st.ball.x - 3, st.ball.y + 4);
      // HUD
      ctx.fillStyle = "#333"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 22);
      ctx.fillText(`Level ${st.level + 1}/6`, W - 100, 22);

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
          <p className="text-muted-foreground text-sm">Swipe to cut threads! Guide the ball into buckets!</p>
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
