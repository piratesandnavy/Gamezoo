import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 500, H = 360;

interface Event { name: string; year: number; era: string; }

const EVENTS: Event[] = [
  { name: "Great Wall of China begun", year: -700, era: "Ancient" },
  { name: "Fall of Rome", year: 476, era: "Ancient" },
  { name: "Magna Carta signed", year: 1215, era: "Medieval" },
  { name: "Black Death in Europe", year: 1347, era: "Medieval" },
  { name: "Gutenberg printing press", year: 1440, era: "Medieval" },
  { name: "Columbus reaches Americas", year: 1492, era: "Renaissance" },
  { name: "Shakespeare born", year: 1564, era: "Renaissance" },
  { name: "Newton's Principia", year: 1687, era: "Enlightenment" },
  { name: "American Revolution", year: 1776, era: "Enlightenment" },
  { name: "French Revolution", year: 1789, era: "Enlightenment" },
  { name: "Napoleon defeated at Waterloo", year: 1815, era: "Industrial" },
  { name: "Telegraph invented", year: 1837, era: "Industrial" },
  { name: "Darwin's Origin of Species", year: 1859, era: "Industrial" },
  { name: "First telephone call", year: 1876, era: "Industrial" },
  { name: "Wright brothers' first flight", year: 1903, era: "Modern" },
  { name: "Titanic sinks", year: 1912, era: "Modern" },
  { name: "World War I ends", year: 1918, era: "Modern" },
  { name: "First TV broadcast", year: 1928, era: "Modern" },
  { name: "World War II ends", year: 1945, era: "Modern" },
  { name: "Moon landing", year: 1969, era: "Modern" },
  { name: "Berlin Wall falls", year: 1989, era: "Modern" },
  { name: "World Wide Web invented", year: 1991, era: "Modern" },
  { name: "iPhone released", year: 2007, era: "Digital" },
  { name: "Mars Perseverance landing", year: 2021, era: "Digital" },
];

const ERA_COLORS: Record<string, { bg: string; fg: string }> = {
  Ancient: { bg: "#5d4037", fg: "#d7ccc8" },
  Medieval: { bg: "#37474f", fg: "#cfd8dc" },
  Renaissance: { bg: "#4a148c", fg: "#e1bee7" },
  Enlightenment: { bg: "#1565c0", fg: "#bbdefb" },
  Industrial: { bg: "#4e342e", fg: "#d7ccc8" },
  Modern: { bg: "#1b5e20", fg: "#c8e6c9" },
  Digital: { bg: "#0d47a1", fg: "#90caf9" },
};

export default function HistoryHuntGame({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const stateRef = useRef<any>(null);
  const mouseRef = useRef({ x: 0, y: 0, down: false });

  const reset = () => { stateRef.current = null; setScore(0); setGameOver(false); setStarted(false); };

  const init = useCallback(() => {
    const shuffled = [...EVENTS].sort(() => Math.random() - 0.5);
    return {
      placed: [] as { event: Event; x: number; correct: boolean }[],
      queue: shuffled,
      current: shuffled[0],
      idx: 0,
      score: 0, streak: 0, lives: 3, gameOver: false,
      feedback: "", feedbackTimer: 0, particles: [] as any[],
    };
  }, []);

  useEffect(() => {
    if (!started || gameOver) return;
    if (!stateRef.current) stateRef.current = init();
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const s = stateRef.current;

    const onMove = (e: MouseEvent) => {
      const r = c.getBoundingClientRect();
      mouseRef.current.x = (e.clientX - r.left) * (W / r.width);
      mouseRef.current.y = (e.clientY - r.top) * (H / r.height);
    };
    const onDown = () => { mouseRef.current.down = true; };
    const onUp = () => {
      if (!mouseRef.current.down) return;
      mouseRef.current.down = false;
      if (s.gameOver || !s.current) return;

      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;

      // timeline area
      if (my > H - 80 && my < H - 30) {
        const yearMin = -800, yearMax = 2100;
        const placedYear = yearMin + (mx / W) * (yearMax - yearMin);
        const diff = Math.abs(placedYear - s.current.year);
        const correct = diff < 80;
        const close = diff < 200;

        const posX = ((s.current.year - yearMin) / (yearMax - yearMin)) * W;
        s.placed.push({ event: s.current, x: posX, correct });

        if (correct) {
          s.streak++; s.score += 100 + s.streak * 20;
          s.feedback = `✓ ${s.current.year} — Perfect! +${100 + s.streak * 20}`;
          playScore();
          for (let i = 0; i < 15; i++) s.particles.push({ x: posX, y: H - 55, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 5, life: 25, color: "#ffd600" });
        } else if (close) {
          s.streak = 0; s.score += 30;
          s.feedback = `~ Close! It was ${s.current.year}. +30`;
          playHit();
        } else {
          s.streak = 0; s.lives--;
          s.feedback = `✗ Wrong! It was ${s.current.year}`;
          playHit();
          if (s.lives <= 0) {
            s.gameOver = true; setScore(s.score); setGameOver(true); playGameOver(); onGameOver(s.score);
          }
        }
        s.feedbackTimer = 90;

        // next
        s.idx++;
        s.current = s.idx < s.queue.length ? s.queue[s.idx] : null;
        if (!s.current && !s.gameOver) {
          s.gameOver = true; setScore(s.score); setGameOver(true); playScore(); onGameOver(s.score);
        }
        setScore(s.score);
      }
    };

    c.addEventListener("mousemove", onMove);
    c.addEventListener("mousedown", onDown);
    c.addEventListener("mouseup", onUp);

    let raf: number, tick = 0;

    const loop = () => {
      tick++;
      if (s.feedbackTimer > 0) s.feedbackTimer--;
      s.particles = s.particles.filter((p: any) => { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life--; return p.life > 0; });

      // ─── RENDER ───
      const era = s.current?.era || "Modern";
      const ec = ERA_COLORS[era] || ERA_COLORS.Modern;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, ec.bg); bg.addColorStop(1, "#0d0d0d");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // era label
      ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.font = "bold 60px serif";
      ctx.fillText(era, W / 2 - ctx.measureText(era).width / 2, H / 2 - 30);

      // current event card
      if (s.current) {
        const cardW = 320, cardH = 80, cardX = (W - cardW) / 2, cardY = 40;
        ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(cardX, cardY, cardW, cardH);
        ctx.strokeStyle = ec.fg; ctx.lineWidth = 2; ctx.strokeRect(cardX, cardY, cardW, cardH);
        ctx.fillStyle = "#fff"; ctx.font = "bold 15px serif";
        ctx.fillText(s.current.name, cardX + 15, cardY + 30);
        ctx.fillStyle = "#aaa"; ctx.font = "13px monospace";
        ctx.fillText("Place on the timeline below ↓", cardX + 15, cardY + 55);
      }

      // timeline
      const tlY = H - 55;
      ctx.fillStyle = "rgba(255,255,255,0.1)"; ctx.fillRect(0, H - 80, W, 50);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(20, tlY); ctx.lineTo(W - 20, tlY); ctx.stroke();

      // year markers
      ctx.font = "9px monospace"; ctx.fillStyle = "#999";
      const yearMin = -800, yearMax = 2100;
      for (let y = -500; y <= 2000; y += 500) {
        const x = ((y - yearMin) / (yearMax - yearMin)) * W;
        ctx.fillRect(x, tlY - 5, 1, 10);
        ctx.fillText(y < 0 ? `${-y}BC` : `${y}`, x - 10, tlY + 16);
      }

      // mouse hover indicator
      if (mouseRef.current.y > H - 80 && mouseRef.current.y < H - 30) {
        ctx.strokeStyle = "#ffd600"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(mouseRef.current.x, H - 80); ctx.lineTo(mouseRef.current.x, H - 30); ctx.stroke();
        const hoverYear = Math.floor(yearMin + (mouseRef.current.x / W) * (yearMax - yearMin));
        ctx.fillStyle = "#ffd600"; ctx.font = "bold 11px monospace";
        ctx.fillText(`${hoverYear < 0 ? `${-hoverYear} BC` : hoverYear}`, mouseRef.current.x - 15, H - 84);
      }

      // placed events
      s.placed.forEach((p: any) => {
        ctx.fillStyle = p.correct ? "#4caf50" : "#f44336";
        ctx.beginPath(); ctx.arc(p.x, tlY, 5, 0, Math.PI * 2); ctx.fill();
      });

      // particles
      s.particles.forEach((p: any) => {
        ctx.globalAlpha = p.life / 25;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 3, 3);
      });
      ctx.globalAlpha = 1;

      // feedback
      if (s.feedbackTimer > 0) {
        ctx.globalAlpha = Math.min(1, s.feedbackTimer / 30);
        ctx.fillStyle = s.feedback.startsWith("✓") ? "#4caf50" : s.feedback.startsWith("~") ? "#ff9800" : "#f44336";
        ctx.font = "bold 14px monospace";
        ctx.fillText(s.feedback, 20, H / 2 + 40);
        ctx.globalAlpha = 1;
      }

      // HUD
      ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(0, 0, W, 26);
      ctx.font = "bold 12px monospace";
      ctx.fillStyle = "#ef5350"; ctx.fillText(`♥ ${s.lives}`, 8, 17);
      ctx.fillStyle = "#ffd600"; ctx.fillText(`Streak: ${s.streak}`, 60, 17);
      ctx.fillStyle = "#aaa"; ctx.fillText(`${s.idx}/${s.queue.length}`, W / 2 - 15, 17);
      ctx.fillStyle = "#fff"; ctx.fillText(`${s.score}pts`, W - 80, 17);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousemove", onMove); c.removeEventListener("mousedown", onDown); c.removeEventListener("mouseup", onUp); };
  }, [started, gameOver, onGameOver, init]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[25/18] bg-black cursor-crosshair" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click on the timeline to place each event in the right year! 📜</p>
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
