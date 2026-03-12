import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playLevelUp, playScore } from "@/lib/game-sounds";

const W = 350, H = 400;

interface Rope { ax: number; ay: number; bx: number; by: number; cut: boolean }
interface Candy { x: number; y: number; vy: number; vx: number; attached: number[] }
interface Star { x: number; y: number; collected: boolean }
interface Mouth { x: number; y: number }

function makeLevel(lvl: number): { ropes: Rope[]; candy: Candy; stars: Star[]; mouth: Mouth } {
  const cx = 100 + Math.random() * 150;
  const cy = 60 + Math.random() * 40;
  const ropeCount = 2 + Math.min(lvl, 2);
  const ropes: Rope[] = Array.from({ length: ropeCount }, (_, i) => ({
    ax: 30 + (i * (W - 60)) / (ropeCount - 1 || 1), ay: 10 + Math.random() * 30,
    bx: cx, by: cy, cut: false
  }));
  const stars: Star[] = Array.from({ length: 3 }, (_, i) => ({
    x: 60 + Math.random() * (W - 120), y: 120 + i * 80 + Math.random() * 30, collected: false
  }));
  const mouth: Mouth = { x: W / 2 + (Math.random() - 0.5) * 100, y: H - 50 };
  return { ropes, candy: { x: cx, y: cy, vy: 0, vx: 0, attached: ropes.map((_, i) => i) }, stars, mouth };
}

export default function SnipSnack({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    ...makeLevel(0), level: 0, score: 0, over: false, fed: false,
    mouseDown: false, mx: 0, my: 0, pmx: 0, pmy: 0
  });

  const reset = () => {
    const l = makeLevel(0);
    s.current = { ...l, level: 0, score: 0, over: false, fed: false, mouseDown: false, mx: 0, my: 0, pmx: 0, pmy: 0 };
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
      // cut detection
      if (st.mouseDown && Math.hypot(st.mx - st.pmx, st.my - st.pmy) > 2) {
        st.ropes.forEach((r, i) => {
          if (r.cut) return;
          // line-segment intersection approximation
          const steps = 5;
          for (let t = 0; t <= steps; t++) {
            const frac = t / steps;
            const rx = r.ax + (r.bx - r.ax) * frac;
            const ry = r.ay + (r.by - r.ay) * frac;
            if (Math.hypot(st.mx - rx, st.my - ry) < 12) {
              r.cut = true;
              st.candy.attached = st.candy.attached.filter(a => a !== i);
              break;
            }
          }
        });
      }

      // candy physics
      if (st.candy.attached.length > 0) {
        // pull toward average anchor
        let tx = 0, ty = 0;
        st.candy.attached.forEach(i => { tx += st.ropes[i].ax; ty += st.ropes[i].ay; });
        tx /= st.candy.attached.length; ty /= st.candy.attached.length;
        // swing toward anchors with gravity
        const ropeLen = 120;
        const dx = st.candy.x - tx, dy = st.candy.y - ty;
        const dist = Math.hypot(dx, dy);
        if (dist > ropeLen) {
          st.candy.x = tx + (dx / dist) * ropeLen;
          st.candy.y = ty + (dy / dist) * ropeLen;
        }
        st.candy.vy += 0.15;
        st.candy.vx *= 0.98; st.candy.vy *= 0.98;
        st.candy.x += st.candy.vx; st.candy.y += st.candy.vy;
        // constrain to rope
        const dx2 = st.candy.x - tx, dy2 = st.candy.y - ty;
        const d2 = Math.hypot(dx2, dy2);
        if (d2 > ropeLen) { st.candy.x = tx + (dx2 / d2) * ropeLen; st.candy.y = ty + (dy2 / d2) * ropeLen; }
        // update rope endpoints
        st.candy.attached.forEach(i => { st.ropes[i].bx = st.candy.x; st.ropes[i].by = st.candy.y; });
      } else {
        // free fall
        st.candy.vy += 0.3; st.candy.y += st.candy.vy; st.candy.x += st.candy.vx;
      }

      // collect stars
      st.stars.forEach(star => {
        if (!star.collected && Math.hypot(st.candy.x - star.x, st.candy.y - star.y) < 22) {
          star.collected = true; st.score += 100; playScore(); setScore(st.score);
        }
      });

      // check mouth
      if (!st.fed && Math.hypot(st.candy.x - st.mouth.x, st.candy.y - st.mouth.y) < 28) {
        st.fed = true; st.score += 200; playScore(); setScore(st.score);
        // next level
        setTimeout(() => {
          playLevelUp(); st.level++;
          if (st.level >= 5) {
            st.over = true; playGameOver(); setGameOver(true);
            if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
          } else {
            const nl = makeLevel(st.level);
            Object.assign(st, nl, { fed: false });
          }
        }, 400);
      }

      // fell off screen
      if (st.candy.y > H + 30 && !st.fed && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      // draw
      ctx.fillStyle = "#f0ead6"; ctx.fillRect(0, 0, W, H);
      // ropes
      st.ropes.forEach(r => {
        if (r.cut) return;
        ctx.strokeStyle = "#8d6e63"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(r.ax, r.ay); ctx.lineTo(r.bx, r.by); ctx.stroke();
        ctx.fillStyle = "#5d4037"; ctx.beginPath(); ctx.arc(r.ax, r.ay, 5, 0, Math.PI * 2); ctx.fill();
      });
      // stars
      st.stars.forEach(star => {
        if (star.collected) return;
        ctx.font = "22px sans-serif"; ctx.fillText("⭐", star.x - 11, star.y + 8);
      });
      // candy
      if (!st.fed) { ctx.font = "26px sans-serif"; ctx.fillText("🍬", st.candy.x - 13, st.candy.y + 9); }
      // mouth
      ctx.font = "32px sans-serif"; ctx.fillText("😋", st.mouth.x - 16, st.mouth.y + 12);
      // HUD
      ctx.fillStyle = "#333"; ctx.font = "bold 14px monospace";
      ctx.fillText(`Score: ${st.score}`, 10, 22);
      ctx.fillText(`Level ${st.level + 1}/5`, W - 90, 22);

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
          <p className="text-muted-foreground text-sm">Swipe to cut ropes! Drop the candy into the mouth 😋</p>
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
