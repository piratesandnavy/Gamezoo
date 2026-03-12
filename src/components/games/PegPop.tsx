import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playBumper, playDrop, playScore, playVictory, playGameOver } from "@/lib/game-sounds";

const W = 380, H = 450, G = 0.18, BALL_R = 6;

interface Peg { x: number; y: number; r: number; hit: boolean; color: string; pts: number }
interface Ball { x: number; y: number; vx: number; vy: number }

function makePegs(): Peg[] {
  const pegs: Peg[] = [];
  const colors = ["#ff9800", "#2196f3", "#4caf50", "#9c27b0", "#f44336"];
  for (let row = 0; row < 8; row++) {
    const count = row % 2 === 0 ? 7 : 6;
    const offset = row % 2 === 0 ? 35 : 60;
    for (let c = 0; c < count; c++) {
      const special = Math.random() < 0.15;
      pegs.push({
        x: offset + c * 50, y: 100 + row * 40,
        r: special ? 8 : 6, hit: false,
        color: special ? "#ffd600" : colors[Math.floor(Math.random() * colors.length)],
        pts: special ? 100 : 25,
      });
    }
  }
  return pegs;
}

export default function PegPop({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    pegs: makePegs(), ball: null as Ball | null, aimX: W / 2, shots: 8, score: 0, over: false, multiplier: 1
  });

  const reset = () => {
    s.current = { pegs: makePegs(), ball: null, aimX: W / 2, shots: 8, score: 0, over: false, multiplier: 1 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();

    const onMove = (e: MouseEvent) => { if (!st.ball) { const r = rect(); st.aimX = (e.clientX - r.left) * (W / r.width); } };
    const onClick = () => {
      if (st.ball || st.shots <= 0) return;
      playDrop();
      st.ball = { x: st.aimX, y: 20, vx: 0, vy: 2 };
      st.shots--; st.multiplier = 1;
    };
    c.addEventListener("mousemove", onMove); c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      ctx.fillStyle = "#0d1b2a"; ctx.fillRect(0, 0, W, H);

      // launcher
      if (!st.ball) {
        ctx.fillStyle = "#aaa"; ctx.beginPath(); ctx.arc(st.aimX, 20, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.2)"; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(st.aimX, 28); ctx.lineTo(st.aimX, 80); ctx.stroke();
        ctx.setLineDash([]);
      }

      // ball physics
      if (st.ball) {
        st.ball.vy += G; st.ball.x += st.ball.vx; st.ball.y += st.ball.vy;
        // bounce walls
        if (st.ball.x < BALL_R) { st.ball.x = BALL_R; st.ball.vx = Math.abs(st.ball.vx) * 0.8; }
        if (st.ball.x > W - BALL_R) { st.ball.x = W - BALL_R; st.ball.vx = -Math.abs(st.ball.vx) * 0.8; }

        // peg collisions
        st.pegs.forEach(p => {
          if (p.hit) return;
          const dist = Math.hypot(st.ball!.x - p.x, st.ball!.y - p.y);
          if (dist < p.r + BALL_R) {
            p.hit = true;
            st.score += p.pts * st.multiplier; st.multiplier++;
            playBumper(); setScore(st.score);
            // bounce
            const nx = (st.ball!.x - p.x) / dist;
            const ny = (st.ball!.y - p.y) / dist;
            const dot = st.ball!.vx * nx + st.ball!.vy * ny;
            st.ball!.vx -= 1.5 * dot * nx;
            st.ball!.vy -= 1.5 * dot * ny;
            st.ball!.x = p.x + nx * (p.r + BALL_R + 1);
            st.ball!.y = p.y + ny * (p.r + BALL_R + 1);
          }
        });

        // bottom buckets
        if (st.ball.y > H - 30) {
          const bucket = Math.floor(st.ball.x / (W / 5));
          const bonuses = [50, 100, 200, 100, 50];
          st.score += bonuses[Math.min(bucket, 4)]; playScore(); setScore(st.score);
          st.ball = null;
          // check end
          if (st.shots <= 0 || st.pegs.every(p => p.hit)) {
            if (!st.over) {
              if (st.pegs.every(p => p.hit)) { st.score += 1000; playVictory(); } else { playGameOver(); }
              st.over = true; setScore(st.score); setGameOver(true);
              if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
            }
          }
        }

        // draw ball
        if (st.ball) {
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(st.ball.x, st.ball.y, BALL_R, 0, Math.PI * 2); ctx.fill();
        }
      }

      // pegs
      st.pegs.forEach(p => {
        if (p.hit) { ctx.globalAlpha = 0.15; }
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      });

      // bottom buckets
      const bw = W / 5;
      [50, 100, 200, 100, 50].forEach((pts, i) => {
        ctx.fillStyle = pts === 200 ? "#ffd600" : pts === 100 ? "#ff9800" : "#666";
        ctx.fillRect(i * bw + 1, H - 25, bw - 2, 25);
        ctx.fillStyle = "#fff"; ctx.font = "bold 10px monospace"; ctx.fillText(`${pts}`, i * bw + bw / 2 - 10, H - 9);
      });

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 13px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 20);
      ctx.fillText(`Balls: ${st.shots}`, W - 80, 20);
      if (st.ball && st.multiplier > 1) {
        ctx.fillStyle = "#ffd600"; ctx.fillText(`x${st.multiplier}`, W / 2 - 10, 20);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousemove", onMove); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[475px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Move mouse to aim, click to drop ball! Hit pegs for points!</p>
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
