import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 300, H = 500;

interface Block { x: number; y: number; w: number; h: number; falling: boolean; vy: number }
interface Debris { x: number; y: number; w: number; h: number; vx: number; vy: number; rot: number; vr: number; color: string; life: number }
interface SmokePuff { x: number; y: number; r: number; alpha: number; vx: number; vy: number }

export default function TowerRise({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    tower: [] as Block[], craneX: 0, craneDir: 1, dropping: null as Block | null,
    score: 0, over: false, speed: 2, blockW: 80, scrollY: 0,
    colors: ["#e91e63", "#9c27b0", "#3f51b5", "#009688", "#ff9800", "#795548", "#607d8b", "#f44336"],
    // Collapse animation state
    collapsing: false, collapseDelay: 0,
    debris: [] as Debris[], smoke: [] as SmokePuff[],
    failBlock: null as (Block & { vx: number; rot: number; vr: number; color: string }) | null,
    towerFall: [] as { block: Block; vx: number; vy: number; rot: number; vr: number; color: string; delay: number }[],
  });

  const reset = () => {
    s.current = {
      tower: [], craneX: 0, craneDir: 1, dropping: null, score: 0, over: false, speed: 2, blockW: 80, scrollY: 0,
      colors: s.current.colors,
      collapsing: false, collapseDelay: 0, debris: [], smoke: [],
      failBlock: null, towerFall: [],
    };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;

    const onClick = () => {
      if (st.dropping || st.over) return;
      st.dropping = { x: st.craneX, y: 30 + st.scrollY, w: st.blockW, h: 25, falling: true, vy: 0 };
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      // crane movement
      if (!st.dropping && !st.collapsing) {
        st.craneX += st.speed * st.craneDir;
        if (st.craneX + st.blockW > W) st.craneDir = -1;
        if (st.craneX < 0) st.craneDir = 1;
      }

      // dropping block
      if (st.dropping && !st.collapsing) {
        st.dropping.vy += 0.3;
        st.dropping.y += st.dropping.vy;

        const landY = st.tower.length === 0 ? H - 25 : st.tower[st.tower.length - 1].y - 25;

        if (st.dropping.y >= landY) {
          st.dropping.y = landY;
          st.dropping.falling = false;

          if (st.tower.length > 0) {
            const prev = st.tower[st.tower.length - 1];
            const overlap = Math.min(st.dropping.x + st.dropping.w, prev.x + prev.w) - Math.max(st.dropping.x, prev.x);
            if (overlap <= 0) {
              // ── FAIL: start collapse animation ──
              st.over = true;
              playHit();

              // The failed block tumbles down
              const failColor = st.colors[st.tower.length % st.colors.length];
              const failDir = st.dropping.x > (prev.x + prev.w / 2) ? 1 : -1;
              st.failBlock = {
                ...st.dropping,
                y: st.dropping.y + st.scrollY,
                vx: failDir * (2 + Math.random() * 2),
                rot: 0,
                vr: failDir * (0.05 + Math.random() * 0.08),
                color: failColor,
              };

              // Smoke puffs at impact point
              for (let i = 0; i < 6; i++) {
                st.smoke.push({
                  x: st.dropping.x + st.dropping.w / 2 + (Math.random() - 0.5) * 30,
                  y: landY + st.scrollY,
                  r: 4 + Math.random() * 8, alpha: 0.6, vx: (Math.random() - 0.5) * 1.5, vy: -0.5 - Math.random() * 1.5,
                });
              }

              // Queue tower blocks to collapse with staggered delay (top-down)
              st.towerFall = st.tower.map((b, i) => ({
                block: { ...b, y: b.y + st.scrollY },
                vx: (Math.random() - 0.5) * 3,
                vy: 0,
                rot: 0,
                vr: (Math.random() - 0.5) * 0.1,
                color: st.colors[i % st.colors.length],
                delay: (st.tower.length - 1 - i) * 4 + 20, // top blocks fall first, after a short pause
              }));

              st.collapsing = true;
              st.collapseDelay = 0;
              st.dropping = null;
              st.tower = []; // clear tower, we'll animate towerFall debris instead

              if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }

              // Delayed game over screen
              setTimeout(() => {
                playGameOver();
                setGameOver(true);
              }, 1800);
              raf = requestAnimationFrame(loop);
              return;
            }
            st.blockW = Math.max(20, overlap);
          }

          st.tower.push({ ...st.dropping });
          st.score += 10;
          st.speed = Math.min(5, 2 + st.tower.length * 0.15);
          playScore(); setScore(st.score);
          st.dropping = null;

          if (st.tower.length > 15) st.scrollY = -(st.tower.length - 15) * 25;
        }
      }

      // ── COLLAPSE ANIMATION ──
      if (st.collapsing) {
        st.collapseDelay++;

        // Animate the failed block tumbling
        if (st.failBlock) {
          st.failBlock.vy = (st.failBlock.vy || 0) + 0.25;
          st.failBlock.x += st.failBlock.vx;
          st.failBlock.y += st.failBlock.vy;
          st.failBlock.rot += st.failBlock.vr;
          // When it hits ground, create debris
          if (st.failBlock.y > H - 10) {
            for (let i = 0; i < 4; i++) {
              st.debris.push({
                x: st.failBlock.x + Math.random() * st.failBlock.w,
                y: H - 10, w: 6 + Math.random() * 8, h: 4 + Math.random() * 6,
                vx: (Math.random() - 0.5) * 4, vy: -2 - Math.random() * 3,
                rot: 0, vr: (Math.random() - 0.5) * 0.2,
                color: st.failBlock.color, life: 60,
              });
            }
            // Dust cloud
            for (let i = 0; i < 5; i++) {
              st.smoke.push({
                x: st.failBlock.x + st.failBlock.w / 2 + (Math.random() - 0.5) * 40,
                y: H - 8, r: 6 + Math.random() * 10, alpha: 0.5,
                vx: (Math.random() - 0.5) * 2, vy: -0.8 - Math.random(),
              });
            }
            st.failBlock = null;
          }
        }

        // Tower blocks collapse with staggered timing
        st.towerFall.forEach((tf) => {
          if (st.collapseDelay < tf.delay) return; // waiting
          tf.vy += 0.3;
          tf.block.x += tf.vx;
          tf.block.y += tf.vy;
          tf.rot += tf.vr;
          // Spawn dust when reaching ground
          if (tf.block.y > H - 10 && tf.vy > 0 && tf.delay !== -1) {
            tf.delay = -1; // mark as landed
            for (let i = 0; i < 3; i++) {
              st.smoke.push({
                x: tf.block.x + tf.block.w / 2 + (Math.random() - 0.5) * 20,
                y: H - 8, r: 5 + Math.random() * 8, alpha: 0.4,
                vx: (Math.random() - 0.5) * 1.5, vy: -0.5 - Math.random(),
              });
            }
          }
        });

        // Small debris physics
        st.debris.forEach((d) => {
          d.vy += 0.2;
          d.x += d.vx; d.y += d.vy; d.rot += d.vr; d.life--;
          if (d.y > H - 5) { d.y = H - 5; d.vy *= -0.3; d.vx *= 0.7; }
        });
        st.debris = st.debris.filter(d => d.life > 0);

        // Smoke puffs
        st.smoke.forEach((p) => {
          p.x += p.vx; p.y += p.vy; p.r += 0.3; p.alpha -= 0.012;
        });
        st.smoke = st.smoke.filter(p => p.alpha > 0);
      }

      // ── DRAW ──
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, "#1a237e"); grad.addColorStop(0.7, "#283593"); grad.addColorStop(1, "#4e342e");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      // ground
      ctx.fillStyle = "#5d4037"; ctx.fillRect(0, H - 5, W, 5);

      // tower (only if not collapsing — during collapse we draw towerFall instead)
      if (!st.collapsing) {
        st.tower.forEach((b, i) => {
          const sy = b.y + st.scrollY;
          if (sy < -30 || sy > H + 30) return;
          ctx.fillStyle = st.colors[i % st.colors.length];
          ctx.fillRect(b.x, sy, b.w, b.h - 2);
          ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.fillRect(b.x, sy + b.h - 4, b.w, 2);
        });
      }

      // Collapsing tower blocks (with rotation)
      st.towerFall.forEach((tf) => {
        if (st.collapseDelay < tf.delay && tf.delay !== -1) {
          // Still standing — draw in place
          ctx.fillStyle = tf.color;
          ctx.fillRect(tf.block.x, tf.block.y, tf.block.w, tf.block.h - 2);
          ctx.fillStyle = "rgba(0,0,0,0.2)"; ctx.fillRect(tf.block.x, tf.block.y + tf.block.h - 4, tf.block.w, 2);
          return;
        }
        ctx.save();
        ctx.translate(tf.block.x + tf.block.w / 2, tf.block.y + tf.block.h / 2);
        ctx.rotate(tf.rot);
        ctx.fillStyle = tf.color;
        ctx.fillRect(-tf.block.w / 2, -tf.block.h / 2, tf.block.w, tf.block.h - 2);
        ctx.restore();
      });

      // Failed block tumbling
      if (st.failBlock) {
        ctx.save();
        ctx.translate(st.failBlock.x + st.failBlock.w / 2, st.failBlock.y + st.failBlock.h / 2);
        ctx.rotate(st.failBlock.rot);
        ctx.fillStyle = st.failBlock.color;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(-st.failBlock.w / 2, -st.failBlock.h / 2, st.failBlock.w, st.failBlock.h - 2);
        ctx.globalAlpha = 1;
        ctx.restore();
      }

      // Debris chunks
      st.debris.forEach((d) => {
        ctx.save();
        ctx.translate(d.x, d.y); ctx.rotate(d.rot);
        ctx.globalAlpha = d.life / 60;
        ctx.fillStyle = d.color;
        ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
        ctx.globalAlpha = 1;
        ctx.restore();
      });

      // Smoke / dust puffs
      st.smoke.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(180,160,140,${p.alpha})`;
        ctx.fill();
      });

      // dropping block
      if (st.dropping) {
        const sy = st.dropping.y + st.scrollY;
        ctx.fillStyle = st.colors[st.tower.length % st.colors.length];
        ctx.fillRect(st.dropping.x, sy, st.dropping.w, st.dropping.h - 2);
      }

      // crane indicator
      if (!st.dropping && !st.over) {
        const craneY = 20;
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.fillRect(st.craneX, craneY, st.blockW, 25);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.strokeRect(st.craneX, craneY, st.blockW, 25);
        ctx.strokeStyle = "rgba(255,255,255,0.1)"; ctx.setLineDash([3, 5]);
        ctx.beginPath(); ctx.moveTo(st.craneX + st.blockW / 2, craneY + 25); ctx.lineTo(st.craneX + st.blockW / 2, H); ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = "#fff"; ctx.font = "bold 22px monospace"; ctx.fillText(`${st.score}`, W / 2 - 15, 18);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-h-[70vh]" style={{ aspectRatio: `${W}/${H}` }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click to drop blocks! Build the tallest tower! 🏗️</p>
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
