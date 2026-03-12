import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playBounce, playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 300, H = 500;
const COLORS = ["#f44336", "#4caf50", "#2196f3", "#ffd600"];
const COLOR_NAMES = ["red", "green", "blue", "yellow"];

interface Gate { y: number; openColor: number; passed: boolean }

export default function ColorGate({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    ballY: 100, ballColor: 0, vy: 0, gates: [] as Gate[],
    score: 0, over: false, scrollY: 0
  });

  const makeGates = () => {
    const g: Gate[] = [];
    for (let i = 0; i < 30; i++) {
      g.push({ y: 200 + i * 120, openColor: Math.floor(Math.random() * COLORS.length), passed: false });
    }
    return g;
  };

  const reset = () => {
    s.current = { ballY: 100, ballColor: 0, vy: 0, gates: makeGates(), score: 0, over: false, scrollY: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onClick = () => {
      if (st.over) return;
      st.vy = -5.5;
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.vy += 0.18;
      st.ballY += st.vy;

      // scroll
      if (st.ballY - st.scrollY > 350) st.scrollY = st.ballY - 350;

      // gate collision
      st.gates.forEach(g => {
        if (g.passed) return;
        const sy = g.y - st.scrollY;
        if (st.ballY >= g.y - 5 && st.ballY <= g.y + 20) {
          if (st.ballColor === g.openColor) {
            g.passed = true; st.score += 10; playScore(); setScore(st.score);
            // change color
            st.ballColor = Math.floor(Math.random() * COLORS.length);
          } else {
            if (!st.over) {
              st.over = true; playGameOver(); setGameOver(true);
              if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
            }
          }
        }
      });

      // death by falling too far or going off top
      const bsy = st.ballY - st.scrollY;
      if (bsy > H + 50 || bsy < -50) {
        if (!st.over) {
          st.over = true; playGameOver(); setGameOver(true);
          if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
        }
      }

      // spawn more
      const maxGY = Math.max(...st.gates.map(g => g.y));
      if (maxGY - st.scrollY < H + 400) {
        for (let i = 0; i < 5; i++) {
          st.gates.push({ y: maxGY + 120 * (i + 1), openColor: Math.floor(Math.random() * COLORS.length), passed: false });
        }
      }

      // draw
      ctx.fillStyle = "#111"; ctx.fillRect(0, 0, W, H);

      // gates
      st.gates.forEach(g => {
        const sy = g.y - st.scrollY;
        if (sy < -30 || sy > H + 30) return;
        // draw 4 colored segments with gap for matching color
        const segW = W / 4;
        COLORS.forEach((col, i) => {
          if (i === g.openColor) {
            ctx.fillStyle = "rgba(255,255,255,0.05)";
          } else {
            ctx.fillStyle = col;
          }
          ctx.fillRect(i * segW, sy, segW, 15);
        });
      });

      // ball
      if (!st.over) {
        ctx.fillStyle = COLORS[st.ballColor];
        ctx.beginPath(); ctx.arc(W / 2, bsy, 12, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();
      }

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 22px monospace"; ctx.fillText(`${st.score}`, W / 2 - 12, 35);

      // color indicator
      ctx.fillStyle = COLORS[st.ballColor];
      ctx.beginPath(); ctx.arc(25, 35, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke();

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[375px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Tap to bounce! Pass through your matching color gate! 🎨</p>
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
