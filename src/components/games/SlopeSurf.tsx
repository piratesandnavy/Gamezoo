import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 400, H = 280;

export default function SlopeSurf({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    birdX: 60, birdY: H / 2, vy: 0, diving: false,
    hills: [] as { x: number; h: number; w: number }[],
    score: 0, over: false, timer: 0, speed: 2, boost: 0, perfect: 0
  });

  const makeHills = () => {
    const hills = [];
    let x = 0;
    while (x < W + 300) {
      const w = 80 + Math.random() * 120;
      const h = 40 + Math.random() * 100;
      hills.push({ x, h, w });
      x += w;
    }
    return hills;
  };

  const reset = () => {
    s.current = { birdX: 60, birdY: H / 2, vy: 0, diving: false, hills: makeHills(), score: 0, over: false, timer: 0, speed: 2, boost: 0, perfect: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    if (st.hills.length === 0) st.hills = makeHills();

    const onDown = () => { st.diving = true; };
    const onUp = () => { st.diving = false; };
    c.addEventListener("mousedown", onDown); c.addEventListener("mouseup", onUp);
    c.addEventListener("touchstart", onDown); c.addEventListener("touchend", onUp);

    let raf: number;
    const loop = () => {
      st.timer++;

      // get ground height at bird X
      const getGroundY = (x: number): number => {
        let gx = 0;
        for (const hill of st.hills) {
          if (x >= hill.x && x < hill.x + hill.w) {
            const t = (x - hill.x) / hill.w;
            const hillY = H - hill.h * Math.sin(t * Math.PI);
            return hillY;
          }
        }
        return H - 20;
      };

      // scroll hills
      st.hills.forEach(h => { h.x -= st.speed; });
      st.hills = st.hills.filter(h => h.x + h.w > -10);
      const lastHill = st.hills[st.hills.length - 1];
      if (lastHill && lastHill.x + lastHill.w < W + 200) {
        const w = 80 + Math.random() * 120;
        const h = 40 + Math.random() * 100;
        st.hills.push({ x: lastHill.x + lastHill.w, h, w });
      }

      const groundY = getGroundY(st.birdX);
      const slope = (getGroundY(st.birdX + 5) - getGroundY(st.birdX - 5)) / 10;

      // physics
      if (st.diving) st.vy += 0.5; else st.vy += 0.15;
      st.birdY += st.vy;

      // touching ground
      if (st.birdY >= groundY - 8) {
        st.birdY = groundY - 8;
        if (slope > 0.1 && st.diving) {
          // going downhill while diving = boost!
          st.boost = Math.min(st.boost + 0.15, 4);
          st.perfect++;
          if (st.perfect > 10) { st.score += 5; playScore(); setScore(st.score); }
        } else if (slope < -0.15) {
          // going uphill, launch!
          st.vy = -(2 + st.boost * 1.5);
          st.boost = Math.max(0, st.boost - 0.5);
          st.perfect = 0;
        } else {
          st.vy = -1;
          st.boost = Math.max(0, st.boost - 0.1);
          st.perfect = 0;
        }
      }

      st.speed = 2 + st.boost;

      // out of bounds
      if (st.birdY < -50) st.birdY = -50;
      if (st.birdY > H + 20) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      if (st.timer % 6 === 0) { st.score++; setScore(st.score); }

      // draw - sunset sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, "#1a237e"); skyGrad.addColorStop(0.4, "#f57c00"); skyGrad.addColorStop(0.7, "#ffb74d"); skyGrad.addColorStop(1, "#fff3e0");
      ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, H);

      // sun
      ctx.fillStyle = "#ff7043"; ctx.globalAlpha = 0.4;
      ctx.beginPath(); ctx.arc(W - 60, 50, 30, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      // hills
      ctx.fillStyle = "#2e7d32";
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x < W; x += 2) {
        ctx.lineTo(x, getGroundY(x));
      }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      // hill shading
      ctx.fillStyle = "#1b5e20"; ctx.globalAlpha = 0.3;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x < W; x += 2) {
        ctx.lineTo(x, getGroundY(x) + 5);
      }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;

      // bird
      if (!st.over) {
        ctx.font = "20px sans-serif";
        ctx.fillText(st.diving ? "🐦" : "🕊️", st.birdX - 10, st.birdY + 8);
        // boost trail
        if (st.boost > 1) {
          for (let i = 0; i < 3; i++) {
            ctx.fillStyle = `rgba(255,200,0,${0.2 + st.boost * 0.1})`;
            ctx.beginPath(); ctx.arc(st.birdX - 10 - Math.random() * 15, st.birdY + (Math.random() - 0.5) * 10, 2 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      ctx.fillStyle = "#fff"; ctx.font = "bold 14px monospace";
      ctx.fillText(`${st.score}`, W / 2 - 10, 22);
      if (st.boost > 0.5) {
        ctx.fillStyle = "#ffd600"; ctx.fillText(`BOOST x${st.boost.toFixed(1)}`, W / 2 - 35, 40);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mouseup", onUp); c.removeEventListener("touchstart", onDown); c.removeEventListener("touchend", onUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[500px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Hold to dive downhill, release to soar! Build boost on slopes! 🐦</p>
          <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">FLY!</button>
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
