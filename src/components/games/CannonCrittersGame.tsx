import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 520, H = 420;

interface Critter { x: number; y: number; vx: number; vy: number; type: number; radius: number; active: boolean; bouncing: boolean; }
interface Block { x: number; y: number; w: number; h: number; hp: number; color: string; }
interface Particle { x: number; y: number; dx: number; dy: number; life: number; color: string; size: number; rot: number; }
interface GroundPiece { x: number; y: number; w: number; h: number; color: string; }

export default function CannonCrittersGame({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const stateRef = useRef<any>(null);

  const reset = () => { stateRef.current = null; setScore(0); setGameOver(false); setStarted(false); };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;

    if (!stateRef.current) {
      stateRef.current = {
        score: 0, shotsLeft: 10, level: 1,
        cannonAngle: -Math.PI / 4, cannonPower: 8,
        aiming: true, critter: null as Critter | null,
        blocks: [] as Block[], particles: [] as Particle[],
        ground: [] as GroundPiece[], tick: 0, gameOver: false,
        mouseX: W / 2, mouseY: H / 2, totalBlocks: 0,
      };
      // Build level
      const s = stateRef.current;
      const buildLevel = () => {
        s.blocks = [];
        const colors = ["#8d6e63", "#a1887f", "#795548", "#6d4c41"];
        // Pyramid structure
        const rows = 3 + s.level;
        for (let r = 0; r < rows; r++) {
          const count = rows - r;
          const startX = 300 + (r * 15);
          for (let c = 0; c < count; c++) {
            s.blocks.push({
              x: startX + c * 32, y: H - 60 - r * 28,
              w: 30, h: 26, hp: 1 + Math.floor(r / 2),
              color: colors[Math.min(r, colors.length - 1)],
            });
          }
        }
        s.totalBlocks = s.blocks.length;
      };
      buildLevel();

      // Ground
      for (let gx = 0; gx < W; gx += 20) {
        s.ground.push({
          x: gx, y: H - 30 + Math.random() * 5,
          w: 22, h: 30 + Math.random() * 10,
          color: `hsl(${25 + Math.random() * 10}, ${60 + Math.random() * 20}%, ${35 + Math.random() * 15}%)`,
        });
      }
    }
    const s = stateRef.current;

    const addParticle = (x: number, y: number, n: number, color: string, spread = 4) => {
      for (let i = 0; i < n; i++) {
        s.particles.push({
          x, y,
          dx: (Math.random() - 0.5) * spread * 2,
          dy: (Math.random() - 1) * spread,
          life: 20 + Math.random() * 30,
          color, size: 2 + Math.random() * 4,
          rot: Math.random() * Math.PI * 2,
        });
      }
    };

    const onMove = (e: MouseEvent) => {
      const rect = c.getBoundingClientRect();
      s.mouseX = (e.clientX - rect.left) * (W / rect.width);
      s.mouseY = (e.clientY - rect.top) * (H / rect.height);
    };

    const onClick = () => {
      if (!s.aiming || s.gameOver) return;
      if (s.shotsLeft <= 0) return;

      const types = [0, 1, 2];
      const type = types[Math.floor(Math.random() * types.length)];
      const cx = 60, cy = H - 80;
      s.critter = {
        x: cx, y: cy,
        vx: Math.cos(s.cannonAngle) * s.cannonPower,
        vy: Math.sin(s.cannonAngle) * s.cannonPower,
        type, radius: type === 2 ? 12 : 8,
        active: true, bouncing: false,
      };
      s.aiming = false;
      s.shotsLeft--;
      addParticle(cx, cy, 10, "#ffab40", 3);
    };

    c.addEventListener("mousemove", onMove);
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      s.tick++;

      if (s.aiming) {
        s.cannonAngle = Math.atan2(s.mouseY - (H - 80), s.mouseX - 60);
        if (s.cannonAngle > -0.1) s.cannonAngle = -0.1;
        if (s.cannonAngle < -Math.PI / 2) s.cannonAngle = -Math.PI / 2;
      }

      // Critter physics
      if (s.critter && s.critter.active) {
        const cr = s.critter;
        cr.vy += 0.25; // gravity
        cr.x += cr.vx;
        cr.y += cr.vy;

        // Ground bounce
        if (cr.y + cr.radius > H - 30) {
          cr.y = H - 30 - cr.radius;
          cr.vy *= -0.4;
          cr.vx *= 0.8;
          cr.bouncing = true;
          if (Math.abs(cr.vy) < 1) { cr.active = false; }
        }

        // Wall bounce
        if (cr.x - cr.radius < 0) { cr.x = cr.radius; cr.vx *= -0.5; }
        if (cr.x + cr.radius > W) { cr.x = W - cr.radius; cr.vx *= -0.5; }

        // Block collision
        for (let i = s.blocks.length - 1; i >= 0; i--) {
          const b = s.blocks[i];
          if (cr.x + cr.radius > b.x && cr.x - cr.radius < b.x + b.w &&
              cr.y + cr.radius > b.y && cr.y - cr.radius < b.y + b.h) {
            b.hp--;
            playHit();
            addParticle(cr.x, cr.y, 6, b.color, 3);

            // Bounce off
            const fromLeft = cr.x < b.x + b.w / 2;
            const fromTop = cr.y < b.y + b.h / 2;
            if (Math.abs(cr.vx) > Math.abs(cr.vy)) {
              cr.vx *= -0.6;
              cr.x += fromLeft ? -5 : 5;
            } else {
              cr.vy *= -0.6;
              cr.y += fromTop ? -5 : 5;
            }

            if (b.hp <= 0) {
              s.score += 100;
              addParticle(b.x + b.w / 2, b.y + b.h / 2, 15, b.color, 5);
              s.blocks.splice(i, 1);
              playScore();
            }
          }
        }

        // Out of bounds / stopped
        if (cr.x > W + 20 || cr.y > H + 20 || (cr.bouncing && Math.abs(cr.vx) < 0.3 && Math.abs(cr.vy) < 0.5)) {
          cr.active = false;
        }

        if (!cr.active) {
          // Check win/lose
          if (s.blocks.length === 0) {
            s.score += s.shotsLeft * 200;
            s.level++;
            s.shotsLeft = Math.max(5, 10 - s.level);
            // Rebuild
            const colors = ["#8d6e63", "#a1887f", "#795548", "#6d4c41"];
            const rows = 3 + s.level;
            for (let r = 0; r < rows; r++) {
              const count = rows - r;
              const startX = 300 + (r * 15);
              for (let c = 0; c < count; c++) {
                s.blocks.push({
                  x: startX + c * 32, y: H - 60 - r * 28,
                  w: 30, h: 26, hp: 1 + Math.floor(r / 2),
                  color: colors[Math.min(r, colors.length - 1)],
                });
              }
            }
            s.totalBlocks = s.blocks.length;
            playScore();
          } else if (s.shotsLeft <= 0) {
            s.gameOver = true;
            setScore(s.score);
            setGameOver(true);
            playGameOver();
            onGameOver(s.score);
          }
          s.critter = null;
          s.aiming = true;
        }
      }

      // Particles
      s.particles.forEach((p: Particle) => {
        p.x += p.dx; p.y += p.dy; p.dy += 0.12; p.life--;
        p.rot += 0.1; p.dx *= 0.97;
      });
      s.particles = s.particles.filter((p: Particle) => p.life > 0);

      if (s.tick % 8 === 0) setScore(s.score);

      // ── RENDER ──
      // Sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, "#64b5f6");
      skyGrad.addColorStop(0.6, "#90caf9");
      skyGrad.addColorStop(1, "#c8e6c9");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, H);

      // Clouds (hand-drawn style)
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      [{ x: 100, y: 50 }, { x: 300, y: 30 }, { x: 420, y: 70 }].forEach(cl => {
        const ox = (cl.x - s.tick * 0.2 + W * 2) % (W + 100) - 50;
        ctx.beginPath();
        ctx.arc(ox, cl.y, 20, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.arc(ox + 18, cl.y + 3, 16, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath();
        ctx.arc(ox - 15, cl.y + 5, 14, 0, Math.PI * 2); ctx.fill();
      });

      // Ground
      s.ground.forEach((g: GroundPiece) => {
        ctx.fillStyle = g.color;
        ctx.fillRect(g.x, g.y, g.w, g.h);
      });
      // Grass tops
      ctx.fillStyle = "#66bb6a";
      ctx.fillRect(0, H - 32, W, 5);

      // Blocks (fortress)
      s.blocks.forEach((b: Block) => {
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        // Brick lines
        ctx.strokeStyle = "rgba(0,0,0,0.2)";
        ctx.lineWidth = 1;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        if (b.hp > 1) {
          ctx.fillStyle = "rgba(0,0,0,0.15)";
          ctx.fillRect(b.x + 2, b.y + b.h / 2, b.w - 4, 1);
        }
        // Damage cracks
        if (b.hp === 1) {
          ctx.strokeStyle = "rgba(0,0,0,0.3)";
          ctx.beginPath();
          ctx.moveTo(b.x + 5, b.y + 3);
          ctx.lineTo(b.x + b.w / 2, b.y + b.h / 2);
          ctx.lineTo(b.x + b.w - 5, b.y + b.h - 3);
          ctx.stroke();
        }
      });

      // Cannon
      ctx.save();
      ctx.translate(60, H - 80);
      // Base
      ctx.fillStyle = "#455a64";
      ctx.beginPath();
      ctx.arc(0, 0, 18, Math.PI, 0);
      ctx.fill();
      // Barrel
      ctx.rotate(s.cannonAngle);
      ctx.fillStyle = "#37474f";
      ctx.fillRect(0, -6, 40, 12);
      ctx.fillStyle = "#263238";
      ctx.beginPath();
      ctx.arc(40, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Wheels
      ctx.fillStyle = "#5d4037";
      ctx.beginPath();
      ctx.arc(50, H - 65, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(70, H - 65, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#795548";
      ctx.beginPath();
      ctx.arc(50, H - 65, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(70, H - 65, 5, 0, Math.PI * 2);
      ctx.fill();

      // Trajectory line
      if (s.aiming && s.shotsLeft > 0) {
        ctx.setLineDash([4, 6]);
        ctx.strokeStyle = "rgba(255,255,255,0.3)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        let tx = 60, ty = H - 80;
        let tvx = Math.cos(s.cannonAngle) * s.cannonPower;
        let tvy = Math.sin(s.cannonAngle) * s.cannonPower;
        ctx.moveTo(tx, ty);
        for (let i = 0; i < 40; i++) {
          tx += tvx; ty += tvy; tvy += 0.25;
          ctx.lineTo(tx, ty);
          if (ty > H - 30) break;
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Flying critter
      if (s.critter && s.critter.active) {
        const cr = s.critter;
        ctx.save();
        ctx.translate(cr.x, cr.y);
        const rot = Math.atan2(cr.vy, cr.vx);
        ctx.rotate(rot);

        if (cr.type === 0) {
          // Red bird
          ctx.fillStyle = "#f44336";
          ctx.beginPath(); ctx.arc(0, 0, cr.radius, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(-2, -3, 3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(3, -3, 3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#333";
          ctx.beginPath(); ctx.arc(-1, -3, 1.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(4, -3, 1.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ff9800";
          ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(12, -2); ctx.lineTo(12, 2); ctx.closePath(); ctx.fill();
        } else if (cr.type === 1) {
          // Blue bird
          ctx.fillStyle = "#2196f3";
          ctx.beginPath(); ctx.arc(0, 0, cr.radius, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(0, -2, 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#333";
          ctx.beginPath(); ctx.arc(1, -2, 2, 0, Math.PI * 2); ctx.fill();
          // Tail feathers
          ctx.fillStyle = "#1565c0";
          ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-14, -4); ctx.lineTo(-12, 2); ctx.closePath(); ctx.fill();
        } else {
          // Yellow bird (bigger)
          ctx.fillStyle = "#fdd835";
          ctx.beginPath(); ctx.arc(0, 0, cr.radius, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(-2, -4, 4, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(4, -4, 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#333";
          ctx.beginPath(); ctx.arc(-1, -4, 2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(5, -4, 2, 0, Math.PI * 2); ctx.fill();
          // Angry eyebrows
          ctx.strokeStyle = "#333";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(-5, -8); ctx.lineTo(0, -6); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(3, -6); ctx.stroke();
          ctx.fillStyle = "#e65100";
          ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(16, -1); ctx.lineTo(16, 3); ctx.closePath(); ctx.fill();
        }
        ctx.restore();

        // Trail particles
        if (s.tick % 2 === 0) {
          const colors = ["#f44336", "#2196f3", "#fdd835"];
          addParticle(cr.x, cr.y, 1, colors[cr.type], 1);
        }
      }

      // Particles
      s.particles.forEach((p: Particle) => {
        ctx.globalAlpha = p.life / 40;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      });
      ctx.globalAlpha = 1;

      // Ammo display
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, W, 28);
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = "#fff";
      ctx.fillText(`Level ${s.level}`, 8, 19);
      ctx.fillStyle = "#ffd740";
      ctx.fillText(`Shots: ${s.shotsLeft}`, 90, 19);
      ctx.fillStyle = "#ef5350";
      ctx.fillText(`Blocks: ${s.blocks.length}`, 210, 19);
      ctx.textAlign = "right";
      ctx.fillStyle = "#aaa";
      ctx.fillText(`${s.score}pts`, W - 8, 19);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("mousemove", onMove); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[13/10] bg-black cursor-crosshair" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Aim with mouse, click to launch critters at the fortress! 🐦💥</p>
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
