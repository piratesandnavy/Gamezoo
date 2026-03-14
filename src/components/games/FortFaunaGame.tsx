import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 520, H = 420;

interface Critter { x: number; y: number; type: number; hp: number; speed: number; }
interface Tower { x: number; y: number; type: number; cooldown: number; range: number; level: number; }
interface Projectile { x: number; y: number; tx: number; ty: number; speed: number; damage: number; color: string; }
interface Particle { x: number; y: number; dx: number; dy: number; life: number; color: string; size: number; }

const PATH: Array<{x: number; y: number}> = [
  { x: 0, y: 200 }, { x: 80, y: 200 }, { x: 80, y: 100 }, { x: 200, y: 100 },
  { x: 200, y: 300 }, { x: 320, y: 300 }, { x: 320, y: 160 }, { x: 440, y: 160 },
  { x: 440, y: 340 }, { x: W, y: 340 },
];

const TOWER_SPOTS = [
  { x: 40, y: 140 }, { x: 140, y: 60 }, { x: 140, y: 200 }, { x: 260, y: 200 },
  { x: 260, y: 360 }, { x: 380, y: 100 }, { x: 380, y: 260 }, { x: 480, y: 280 },
];

export default function FortFaunaGame({ onGameOver }: GameComponentProps) {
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
        score: 0, gold: 100, lives: 20, wave: 0, waveTimer: 120,
        critters: [] as Critter[], towers: [] as Tower[],
        projectiles: [] as Projectile[], particles: [] as Particle[],
        gameOver: false, tick: 0, spawnsLeft: 0, spawnTimer: 0,
        selectedSpot: -1,
      };
    }
    const s = stateRef.current;

    const onClick = (e: MouseEvent) => {
      const rect = c.getBoundingClientRect();
      const mx = (e.clientX - rect.left) * (W / rect.width);
      const my = (e.clientY - rect.top) * (H / rect.height);

      // Check tower spots
      for (let i = 0; i < TOWER_SPOTS.length; i++) {
        const sp = TOWER_SPOTS[i];
        if (Math.hypot(mx - sp.x, my - sp.y) < 20) {
          const existing = s.towers.find((t: Tower) => Math.hypot(t.x - sp.x, t.y - sp.y) < 5);
          if (!existing && s.gold >= 25) {
            s.gold -= 25;
            s.towers.push({ x: sp.x, y: sp.y, type: Math.floor(Math.random() * 3), cooldown: 0, range: 80, level: 1 });
            playScore();
          } else if (existing && s.gold >= 40 && existing.level < 3) {
            s.gold -= 40;
            existing.level++;
            existing.range += 15;
            playScore();
          }
        }
      }
    };
    c.addEventListener("click", onClick);

    const addParticle = (x: number, y: number, n: number, color: string) => {
      for (let i = 0; i < n; i++) {
        s.particles.push({ x, y, dx: (Math.random() - 0.5) * 4, dy: (Math.random() - 0.5) * 4, life: 20 + Math.random() * 20, color, size: 2 + Math.random() * 3 });
      }
    };

    const getPathPos = (t: number): {x: number; y: number} => {
      const totalLen = PATH.reduce((acc, p, i) => i === 0 ? 0 : acc + Math.hypot(p.x - PATH[i-1].x, p.y - PATH[i-1].y), 0);
      let target = t * totalLen;
      for (let i = 1; i < PATH.length; i++) {
        const segLen = Math.hypot(PATH[i].x - PATH[i-1].x, PATH[i].y - PATH[i-1].y);
        if (target <= segLen) {
          const frac = target / segLen;
          return { x: PATH[i-1].x + (PATH[i].x - PATH[i-1].x) * frac, y: PATH[i-1].y + (PATH[i].y - PATH[i-1].y) * frac };
        }
        target -= segLen;
      }
      return PATH[PATH.length - 1];
    };

    let raf: number;
    const loop = () => {
      s.tick++;

      if (!s.gameOver) {
        // Waves
        if (s.spawnsLeft <= 0 && s.critters.length === 0) {
          s.waveTimer--;
          if (s.waveTimer <= 0) {
            s.wave++;
            s.spawnsLeft = 5 + s.wave * 2;
            s.spawnTimer = 0;
            s.waveTimer = 300;
          }
        }

        // Spawn critters
        if (s.spawnsLeft > 0) {
          s.spawnTimer--;
          if (s.spawnTimer <= 0) {
            const type = s.wave > 3 ? Math.floor(Math.random() * 3) : 0;
            s.critters.push({
              x: 0, y: 200,
              type,
              hp: (type + 1) * (2 + s.wave),
              speed: 0.002 + (type === 2 ? 0 : type === 1 ? 0.001 : 0.002),
            });
            (s.critters[s.critters.length - 1] as any).t = 0;
            s.spawnsLeft--;
            s.spawnTimer = 30;
          }
        }

        // Move critters
        s.critters.forEach((cr: any) => {
          cr.t += cr.speed;
          const pos = getPathPos(cr.t);
          cr.x = pos.x;
          cr.y = pos.y;
        });

        // Critters reaching end
        s.critters = s.critters.filter((cr: any) => {
          if (cr.t >= 1) {
            s.lives--;
            playHit();
            return false;
          }
          return true;
        });

        // Towers shoot
        s.towers.forEach((tw: Tower) => {
          if (tw.cooldown > 0) { tw.cooldown--; return; }
          let closest: Critter | null = null;
          let closestDist = Infinity;
          s.critters.forEach((cr: Critter) => {
            const d = Math.hypot(cr.x - tw.x, cr.y - tw.y);
            if (d < tw.range && d < closestDist) { closest = cr; closestDist = d; }
          });
          if (closest) {
            const colors = ["#76ff03", "#ff9100", "#40c4ff"];
            s.projectiles.push({
              x: tw.x, y: tw.y,
              tx: (closest as Critter).x, ty: (closest as Critter).y,
              speed: 5, damage: tw.level * (tw.type + 1),
              color: colors[tw.type],
            });
            tw.cooldown = Math.max(10, 30 - tw.level * 5);
          }
        });

        // Projectiles
        s.projectiles = s.projectiles.filter((p: Projectile) => {
          const dx = p.tx - p.x, dy = p.ty - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist < p.speed) {
            // Hit
            let hit = false;
            s.critters = s.critters.filter((cr: Critter) => {
              if (!hit && Math.hypot(cr.x - p.tx, cr.y - p.ty) < 15) {
                cr.hp -= p.damage;
                if (cr.hp <= 0) {
                  s.score += (cr.type + 1) * 10;
                  s.gold += 5 + cr.type * 3;
                  addParticle(cr.x, cr.y, 12, p.color);
                  playScore();
                  hit = true;
                  return false;
                }
                addParticle(cr.x, cr.y, 4, "#fff");
                hit = true;
              }
              return true;
            });
            return false;
          }
          p.x += (dx / dist) * p.speed;
          p.y += (dy / dist) * p.speed;
          return true;
        });

        // Particles
        s.particles.forEach((p: Particle) => { p.x += p.dx; p.y += p.dy; p.life--; p.dx *= 0.95; p.dy *= 0.95; });
        s.particles = s.particles.filter((p: Particle) => p.life > 0);

        if (s.tick % 8 === 0) setScore(s.score);

        if (s.lives <= 0 && !s.gameOver) {
          s.gameOver = true;
          setScore(s.score);
          setGameOver(true);
          playGameOver();
          onGameOver(s.score);
        }
      }

      // ── RENDER ──
      // Hand-drawn grass background
      const grassGrad = ctx.createLinearGradient(0, 0, 0, H);
      grassGrad.addColorStop(0, "#2e7d32");
      grassGrad.addColorStop(1, "#1b5e20");
      ctx.fillStyle = grassGrad;
      ctx.fillRect(0, 0, W, H);

      // Grass texture
      ctx.fillStyle = "rgba(0,0,0,0.03)";
      for (let i = 0; i < 200; i++) {
        const gx = (i * 73 + s.tick * 0) % W;
        const gy = (i * 47) % H;
        ctx.fillRect(gx, gy, 2, 6);
      }

      // Path - dirt road with sketched edges
      ctx.strokeStyle = "#8d6e63";
      ctx.lineWidth = 28;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      PATH.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();
      ctx.strokeStyle = "#a1887f";
      ctx.lineWidth = 22;
      ctx.beginPath();
      PATH.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.stroke();
      // Sketchy path border
      ctx.strokeStyle = "rgba(0,0,0,0.15)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      PATH.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y - 14) : ctx.lineTo(p.x, p.y - 14));
      ctx.stroke();
      ctx.beginPath();
      PATH.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y + 14) : ctx.lineTo(p.x, p.y + 14));
      ctx.stroke();
      ctx.setLineDash([]);

      // Tower spots
      TOWER_SPOTS.forEach((sp) => {
        const hasTower = s.towers.some((t: Tower) => Math.hypot(t.x - sp.x, t.y - sp.y) < 5);
        if (!hasTower) {
          ctx.strokeStyle = "rgba(255,255,255,0.3)";
          ctx.lineWidth = 2;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "rgba(255,255,255,0.1)";
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.4)";
          ctx.font = "10px monospace";
          ctx.textAlign = "center";
          ctx.fillText("25g", sp.x, sp.y + 4);
        }
      });

      // Towers
      s.towers.forEach((tw: Tower) => {
        // Base
        ctx.fillStyle = "#455a64";
        ctx.beginPath();
        ctx.arc(tw.x, tw.y, 12 + tw.level * 2, 0, Math.PI * 2);
        ctx.fill();
        // Tower body
        const colors = ["#4caf50", "#ff9800", "#2196f3"];
        ctx.fillStyle = colors[tw.type];
        ctx.beginPath();
        ctx.arc(tw.x, tw.y, 8 + tw.level, 0, Math.PI * 2);
        ctx.fill();
        // Level indicator
        ctx.fillStyle = "#fff";
        ctx.font = "bold 9px monospace";
        ctx.textAlign = "center";
        ctx.fillText(`${tw.level}`, tw.x, tw.y + 3);
        // Range indicator (subtle)
        ctx.strokeStyle = `rgba(255,255,255,0.05)`;
        ctx.beginPath();
        ctx.arc(tw.x, tw.y, tw.range, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Critters
      s.critters.forEach((cr: Critter) => {
        ctx.save();
        ctx.translate(cr.x, cr.y);
        if (cr.type === 0) {
          // Bunny
          ctx.fillStyle = "#f5f5f5";
          ctx.beginPath(); ctx.ellipse(0, 0, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#e0e0e0";
          ctx.beginPath(); ctx.ellipse(-3, -12, 3, 7, -0.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(3, -12, 3, 7, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#f48fb1";
          ctx.beginPath(); ctx.ellipse(-3, -12, 1.5, 4, -0.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(3, -12, 1.5, 4, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#333";
          ctx.beginPath(); ctx.arc(-3, -2, 1.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(3, -2, 1.5, 0, Math.PI * 2); ctx.fill();
        } else if (cr.type === 1) {
          // Fox
          ctx.fillStyle = "#e65100";
          ctx.beginPath(); ctx.ellipse(0, 0, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#bf360c";
          ctx.beginPath();
          ctx.moveTo(-5, -8); ctx.lineTo(-8, -16); ctx.lineTo(-1, -10); ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(5, -8); ctx.lineTo(8, -16); ctx.lineTo(1, -10); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.ellipse(0, 3, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#333";
          ctx.beginPath(); ctx.arc(-3, -3, 1.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(3, -3, 1.5, 0, Math.PI * 2); ctx.fill();
        } else {
          // Bear
          ctx.fillStyle = "#5d4037";
          ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#4e342e";
          ctx.beginPath(); ctx.arc(-8, -10, 5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(8, -10, 5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#8d6e63";
          ctx.beginPath(); ctx.ellipse(0, 4, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#333";
          ctx.beginPath(); ctx.arc(-4, -2, 2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(4, -2, 2, 0, Math.PI * 2); ctx.fill();
        }
        // HP bar
        const maxHp = (cr.type + 1) * (2 + s.wave);
        ctx.fillStyle = "#333";
        ctx.fillRect(-10, -20, 20, 3);
        ctx.fillStyle = "#76ff03";
        ctx.fillRect(-10, -20, 20 * (cr.hp / maxHp), 3);
        ctx.restore();
      });

      // Projectiles
      s.projectiles.forEach((p: Projectile) => {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });

      // Particles
      s.particles.forEach((p: Particle) => {
        ctx.globalAlpha = p.life / 30;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      });
      ctx.globalAlpha = 1;

      // HUD
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(0, 0, W, 28);
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = "#f44336";
      ctx.fillText(`♥ ${s.lives}`, 8, 19);
      ctx.fillStyle = "#ffd740";
      ctx.fillText(`💰 ${s.gold}`, 80, 19);
      ctx.fillStyle = "#fff";
      ctx.fillText(`Wave ${s.wave}`, 170, 19);
      ctx.textAlign = "right";
      ctx.fillStyle = "#aaa";
      ctx.fillText(`${s.score}pts`, W - 8, 19);

      // Wave countdown
      if (s.spawnsLeft <= 0 && s.critters.length === 0 && s.waveTimer > 0) {
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.font = "bold 16px monospace";
        ctx.fillText(`Next wave in ${Math.ceil(s.waveTimer / 60)}s`, W / 2, H / 2);
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[13/10] bg-black cursor-pointer" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click empty spots to build towers (25g). Click towers to upgrade (40g). Defend your fort! 🏰</p>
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
