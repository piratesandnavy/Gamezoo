import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playScore, playHit, playGameOver } from "@/lib/game-sounds";

const W = 350, H = 350;

interface Wall { angle: number; gapStart: number; gapSize: number }

export default function HexSpin({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    playerAngle: 0, walls: [] as Wall[], score: 0, over: false,
    timer: 0, rotSpeed: 0.02, bgAngle: 0, speed: 1.2
  });

  const reset = () => {
    s.current = { playerAngle: 0, walls: [], score: 0, over: false, timer: 0, rotSpeed: 0.02, bgAngle: 0, speed: 1.2 };
    savedRef.current = false; setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const CX = W / 2, CY = H / 2;
    let mouseLeft = false;

    const onDown = (e: MouseEvent) => {
      const r = c.getBoundingClientRect();
      mouseLeft = (e.clientX - r.left) < r.width / 2;
    };
    const onMove = (e: MouseEvent) => {
      const r = c.getBoundingClientRect();
      mouseLeft = (e.clientX - r.left) < r.width / 2;
    };
    c.addEventListener("mousedown", onDown); c.addEventListener("mousemove", onMove);

    // spawn initial walls
    for (let i = 0; i < 8; i++) {
      st.walls.push({ angle: 0, gapStart: Math.random() * Math.PI * 2, gapSize: 0.8 + Math.random() * 0.6 });
    }

    let raf: number;
    const loop = () => {
      st.timer++;
      st.bgAngle += st.rotSpeed;

      // player movement
      const turnSpeed = 0.05;
      if (mouseLeft) st.playerAngle -= turnSpeed;
      else st.playerAngle += turnSpeed;

      // walls shrink inward
      st.walls.forEach(w => { w.angle += st.speed * 0.015; });

      // spawn new walls from outside
      if (st.timer % Math.max(20, 40 - Math.floor(st.score / 10)) === 0) {
        st.walls.push({
          angle: 0,
          gapStart: Math.random() * Math.PI * 2,
          gapSize: Math.max(0.4, 0.9 - st.score * 0.01)
        });
      }

      // check collision at player radius
      const playerR = 35;
      const wallR = (w: Wall) => 160 - w.angle * 800;
      st.walls.forEach(w => {
        const r = wallR(w);
        if (Math.abs(r - playerR) < 6) {
          // check if player is in gap
          let pAngle = ((st.playerAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          let gStart = ((w.gapStart + st.bgAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          let diff = Math.abs(pAngle - gStart);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff >= w.gapSize / 2) {
            if (!st.over) {
              st.over = true; playHit(); setGameOver(true);
              if (!savedRef.current) { savedRef.current = true; playGameOver(); onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
            }
          }
        }
      });

      // score and cleanup
      st.walls = st.walls.filter(w => {
        const r = wallR(w);
        if (r < 20) { st.score++; playScore(); setScore(st.score); return false; }
        return r < 200;
      });

      st.speed = 1.2 + st.score * 0.02;

      // draw
      const hue = (st.timer * 0.5) % 360;
      ctx.fillStyle = `hsl(${hue}, 20%, 8%)`; ctx.fillRect(0, 0, W, H);

      // hexagonal background pattern
      ctx.save(); ctx.translate(CX, CY); ctx.rotate(st.bgAngle);
      for (let ring = 20; ring < 180; ring += 30) {
        ctx.strokeStyle = `hsla(${hue}, 30%, 20%, 0.3)`; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const x = Math.cos(a) * ring, y = Math.sin(a) * ring;
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      // walls
      st.walls.forEach(w => {
        const r = wallR(w);
        if (r < 10 || r > 180) return;
        const segments = 24;
        for (let i = 0; i < segments; i++) {
          const a1 = (i / segments) * Math.PI * 2;
          const mid = a1 + Math.PI / segments;
          let normMid = ((mid % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          let gStart = ((w.gapStart + st.bgAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          let diff = Math.abs(normMid - gStart);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < w.gapSize / 2) continue;

          const a2 = ((i + 1) / segments) * Math.PI * 2;
          ctx.strokeStyle = `hsl(${(hue + r) % 360}, 70%, 55%)`; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(CX, CY, r, a1, a2); ctx.stroke();
        }
      });

      // player
      const px = CX + Math.cos(st.playerAngle) * playerR;
      const py = CY + Math.sin(st.playerAngle) * playerR;
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
      ctx.shadowColor = "#fff"; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;

      // center
      ctx.fillStyle = `hsl(${hue}, 50%, 30%)`; ctx.beginPath(); ctx.arc(CX, CY, 12, 0, Math.PI * 2); ctx.fill();

      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 22px monospace"; ctx.fillText(`${st.score}`, CX - 10, 28);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousedown", onDown); c.removeEventListener("mousemove", onMove); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[438px]" style={{ aspectRatio: "1" }} />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Move mouse left/right to orbit! Dodge closing walls! ⬡</p>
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
