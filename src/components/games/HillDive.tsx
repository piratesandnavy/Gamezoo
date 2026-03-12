import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 380, H = 260;

export default function HillDive({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    px: 80, py: H / 2, vy: 0, diving: false,
    terrain: [] as number[], scroll: 0,
    score: 0, over: false, timer: 0, speed: 2, combo: 0
  });

  const makeTerrain = () => {
    const t: number[] = [];
    let h = H * 0.6;
    for (let i = 0; i < W + 400; i++) {
      h += Math.sin(i * 0.02) * 1.5 + Math.sin(i * 0.007) * 2 + (Math.random() - 0.5) * 0.5;
      h = Math.max(H * 0.25, Math.min(H * 0.85, h));
      t.push(h);
    }
    return t;
  };

  const reset = () => {
    s.current = { px: 80, py: H / 2, vy: 0, diving: false, terrain: makeTerrain(), scroll: 0, score: 0, over: false, timer: 0, speed: 2, combo: 0 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    if (st.terrain.length === 0) st.terrain = makeTerrain();

    const onDown = () => { st.diving = true; };
    const onUp = () => { st.diving = false; };
    c.addEventListener("mousedown", onDown); c.addEventListener("mouseup", onUp);
    c.addEventListener("touchstart", onDown); c.addEventListener("touchend", onUp);

    let raf: number;
    const loop = () => {
      st.timer++;
      st.scroll += st.speed;

      // extend terrain
      while (st.scroll + W + 100 > st.terrain.length) {
        let h = st.terrain[st.terrain.length - 1];
        for (let i = 0; i < 100; i++) {
          h += Math.sin((st.terrain.length + i) * 0.02) * 1.5 + Math.sin((st.terrain.length + i) * 0.007) * 2;
          h = Math.max(H * 0.25, Math.min(H * 0.85, h));
          st.terrain.push(h);
        }
      }

      const idx = Math.floor(st.scroll + st.px);
      const groundY = st.terrain[idx] || H * 0.6;
      const slope = idx > 0 ? (st.terrain[idx] - st.terrain[idx - 5]) / 5 : 0;

      if (st.diving) st.vy += 0.6; else st.vy += 0.18;
      st.py += st.vy;

      const onGround = st.py >= groundY - 6;
      if (onGround) {
        st.py = groundY - 6;
        if (slope > 0.3 && st.diving) {
          st.speed = Math.min(st.speed + 0.08, 7);
          st.combo++;
          if (st.combo > 5) { st.score += st.combo; playScore(); setScore(st.score); }
        } else if (slope < -0.2) {
          st.vy = -(1.5 + st.speed * 0.8);
          st.combo = 0;
        } else {
          st.vy = -0.5;
          st.speed = Math.max(1.5, st.speed - 0.03);
          st.combo = 0;
        }
      }

      if (st.speed < 0.5) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      if (st.timer % 5 === 0) { st.score++; setScore(st.score); }

      // draw - night sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, "#0d47a1"); skyGrad.addColorStop(0.5, "#4a148c"); skyGrad.addColorStop(1, "#1a0533");
      ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, H);

      // stars
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.3 + (i % 3) * 0.2})`;
        ctx.fillRect((i * 41 + st.timer * 0.02) % W, (i * 29) % (H * 0.4), 1, 1);
      }

      // terrain
      ctx.fillStyle = "#1b5e20";
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x < W; x++) {
        const ti = Math.floor(st.scroll + x);
        ctx.lineTo(x, st.terrain[ti] || H);
      }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      // snow caps
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x < W; x++) {
        const ti = Math.floor(st.scroll + x);
        const ty = st.terrain[ti] || H;
        ctx.lineTo(x, ty + 3);
      }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      // player
      if (!st.over) {
        ctx.font = "18px sans-serif";
        ctx.fillText(st.diving ? "🐧" : "🐦", st.px - 9, st.py + 6);
        if (st.combo > 3) {
          ctx.fillStyle = "#ffd600"; ctx.font = "bold 10px monospace";
          ctx.fillText(`x${st.combo}!`, st.px + 12, st.py - 5);
        }
        if (st.speed > 4) {
          for (let i = 0; i < 2; i++) {
            ctx.fillStyle = `rgba(255,255,255,${0.2})`;
            ctx.beginPath(); ctx.arc(st.px - 8 - Math.random() * 10, st.py + (Math.random() - 0.5) * 6, 1.5, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      ctx.fillStyle = "#fff"; ctx.font = "bold 13px monospace";
      ctx.fillText(`${st.score}`, W / 2 - 10, 20);
      // speed meter
      const speedPct = (st.speed - 1.5) / 5.5;
      ctx.fillStyle = "rgba(255,255,255,0.2)"; ctx.fillRect(10, H - 12, 60, 5);
      ctx.fillStyle = st.speed > 4 ? "#ffd600" : "#76ff03"; ctx.fillRect(10, H - 12, 60 * speedPct, 5);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mouseup", onUp); c.removeEventListener("touchstart", onDown); c.removeEventListener("touchend", onUp); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[475px]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Hold to dive on downhills, release to fly! Keep your speed up! 🐧</p>
          <button onClick={() => setStarted(true)} className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-display">DIVE!</button>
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
