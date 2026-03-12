import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 350, H = 400, G = 0.18;

interface Paper { x: number; y: number; vx: number; vy: number; rot: number; vr: number; landed: boolean }

export default function OfficeToss({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    paper: null as Paper | null, binX: W / 2, binW: 50, score: 0, round: 0, maxRounds: 10, over: false,
    dragging: false, startX: 0, startY: 0, mx: 0, my: 0, wind: 0, fan: 0
  });

  const reset = () => {
    s.current = { paper: null, binX: W / 2, binW: 50, score: 0, round: 0, maxRounds: 10, over: false, dragging: false, startX: 0, startY: 0, mx: 0, my: 0, wind: 0, fan: 0 };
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
    st.paper = null;
    st.binX = 80 + Math.random() * (W - 160);
    st.binW = Math.max(35, 55 - st.round * 2);
    st.wind = (Math.random() - 0.5) * 0.15 * Math.min(st.round, 6);
    st.fan = st.round > 4 ? (Math.random() - 0.5) * 0.3 : 0;
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();
    nextRound(); st.round = 0;

    const onDown = (e: MouseEvent) => {
      if (st.paper) return;
      const r = rect(); st.startX = st.mx = (e.clientX - r.left) * (W / r.width); st.startY = st.my = (e.clientY - r.top) * (H / r.height);
      if (st.startY > H - 100) st.dragging = true;
    };
    const onMove = (e: MouseEvent) => { if (!st.dragging) return; const r = rect(); st.mx = (e.clientX - r.left) * (W / r.width); st.my = (e.clientY - r.top) * (H / r.height); };
    const onUp = () => {
      if (!st.dragging) return; st.dragging = false;
      const dx = st.mx - st.startX, dy = st.my - st.startY;
      st.paper = { x: W / 2, y: H - 60, vx: dx * 0.08, vy: dy * 0.12, rot: 0, vr: (Math.random() - 0.5) * 0.2, landed: false };
    };
    c.addEventListener("mousedown", onDown); c.addEventListener("mousemove", onMove); c.addEventListener("mouseup", onUp);

    let raf: number;
    const loop = () => {
      ctx.fillStyle = "#f5f0e8"; ctx.fillRect(0, 0, W, H);
      // desk
      ctx.fillStyle = "#8d6e63"; ctx.fillRect(0, H - 20, W, 20);
      // bin
      ctx.fillStyle = "#546e7a"; ctx.fillRect(st.binX - st.binW / 2, 80, st.binW, 50);
      ctx.fillStyle = "#37474f"; ctx.fillRect(st.binX - st.binW / 2 - 3, 78, st.binW + 6, 8);
      // wind indicator
      if (Math.abs(st.wind) > 0.01) {
        ctx.fillStyle = "#90a4ae"; ctx.font = "12px monospace";
        ctx.fillText(st.wind > 0 ? `Wind →` : `← Wind`, W / 2 - 25, 25);
      }
      if (Math.abs(st.fan) > 0.01) {
        ctx.font = "20px sans-serif"; ctx.fillText("🌀", st.fan > 0 ? 10 : W - 30, 70);
      }

      // paper physics
      if (st.paper && !st.paper.landed) {
        st.paper.vy += G; st.paper.vx += st.wind + st.fan * Math.sin(Date.now() * 0.005);
        st.paper.x += st.paper.vx; st.paper.y += st.paper.vy;
        st.paper.rot += st.paper.vr;

        // check bin landing
        if (st.paper.y > 90 && st.paper.y < 140 && st.paper.x > st.binX - st.binW / 2 + 5 && st.paper.x < st.binX + st.binW / 2 - 5) {
          st.paper.landed = true;
          const dist = Math.abs(st.paper.x - st.binX);
          const pts = dist < 8 ? 150 : dist < 20 ? 100 : 50;
          st.score += pts; playScore(); setScore(st.score);
          setTimeout(() => nextRound(), 500);
        }
        // missed
        if (st.paper.y > H + 20 || st.paper.x < -30 || st.paper.x > W + 30) {
          st.paper.landed = true;
          setTimeout(() => nextRound(), 400);
        }
      }

      // draw paper
      if (st.paper) {
        ctx.save(); ctx.translate(st.paper.x, st.paper.y); ctx.rotate(st.paper.rot);
        ctx.fillStyle = st.paper.landed ? "#e0e0e0" : "#fff";
        ctx.fillRect(-12, -15, 24, 30);
        ctx.strokeStyle = "#bbb"; ctx.strokeRect(-12, -15, 24, 30);
        // lines on paper
        ctx.strokeStyle = "#ccc"; ctx.lineWidth = 0.5;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-8, -10 + i * 8); ctx.lineTo(8, -10 + i * 8); ctx.stroke(); }
        ctx.restore();
      }

      // drag indicator
      if (st.dragging) {
        ctx.strokeStyle = "rgba(0,0,0,0.2)"; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(st.startX, st.startY); ctx.lineTo(st.mx, st.my); ctx.stroke();
        ctx.setLineDash([]);
      }

      // ready indicator
      if (!st.paper && !st.over) {
        ctx.font = "24px sans-serif"; ctx.fillText("📄", W / 2 - 12, H - 50);
        ctx.fillStyle = "#999"; ctx.font = "11px monospace"; ctx.fillText("drag to toss", W / 2 - 35, H - 28);
      }

      // HUD
      ctx.fillStyle = "#333"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 18);
      ctx.fillText(`${st.round + 1}/${st.maxRounds}`, W - 50, 18);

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
          <p className="text-muted-foreground text-sm">Drag to flick paper into the bin! Watch for wind! 📄</p>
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
