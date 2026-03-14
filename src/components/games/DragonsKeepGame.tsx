import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 500, H = 320;
const GRAVITY = 0.5;
const GROUND_Y = H - 40;

interface Enemy { x: number; y: number; w: number; h: number; type: "skeleton" | "bat" | "dragon"; hp: number; maxHp: number; dir: number; vy: number; hit: number; }
interface Platform { x: number; y: number; w: number; }
interface Coin { x: number; y: number; taken: boolean; }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number; }

export default function DragonsKeepGame({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const keysRef = useRef(new Set<string>());
  const stateRef = useRef<any>(null);

  const reset = () => { stateRef.current = null; setScore(0); setGameOver(false); setStarted(false); };

  const init = useCallback(() => {
    const platforms: Platform[] = [];
    const enemies: Enemy[] = [];
    const coins: Coin[] = [];
    // generate world
    for (let i = 0; i < 60; i++) {
      const px = 200 + i * 180 + Math.random() * 100;
      const py = GROUND_Y - 40 - Math.random() * 100;
      platforms.push({ x: px, y: py, w: 60 + Math.random() * 60 });
      if (Math.random() > 0.4) coins.push({ x: px + 20, y: py - 20, taken: false });
    }
    for (let i = 0; i < 30; i++) {
      const ex = 400 + i * 350 + Math.random() * 200;
      const types: Enemy["type"][] = ["skeleton", "skeleton", "bat", "bat", "skeleton"];
      const t = types[Math.floor(Math.random() * types.length)];
      const hp = t === "skeleton" ? 3 : t === "bat" ? 2 : 8;
      enemies.push({ x: ex, y: t === "bat" ? GROUND_Y - 80 - Math.random() * 60 : GROUND_Y - 28, w: 24, h: 28, type: t, hp, maxHp: hp, dir: -1, vy: 0, hit: 0 });
    }
    // boss dragon every 2000px
    for (let i = 0; i < 5; i++) {
      enemies.push({ x: 2000 + i * 2500, y: GROUND_Y - 50, w: 48, h: 40, type: "dragon", hp: 10 + i * 5, maxHp: 10 + i * 5, dir: -1, vy: 0, hit: 0 });
    }
    return {
      px: 50, py: GROUND_Y - 24, vx: 0, vy: 0, onGround: false,
      hp: 10, maxHp: 10, xp: 0, level: 1, score: 0, attacking: 0,
      camX: 0, facing: 1, invuln: 0,
      platforms, enemies, coins, particles: [] as Particle[], gameOver: false,
    };
  }, []);

  useEffect(() => {
    if (!started || gameOver) return;
    if (!stateRef.current) stateRef.current = init();
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    const s = stateRef.current;

    const kd = (e: KeyboardEvent) => { keysRef.current.add(e.key); e.preventDefault(); };
    const ku = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);

    let raf: number, tick = 0;

    const addParticles = (x: number, y: number, c: string, n: number) => {
      for (let i = 0; i < n; i++) s.particles.push({ x, y, vx: (Math.random() - 0.5) * 5, vy: -Math.random() * 4, life: 15 + Math.random() * 10, color: c, size: 2 + Math.random() * 3 });
    };

    const loop = () => {
      tick++;
      const keys = keysRef.current;

      if (!s.gameOver) {
        // input
        if (keys.has("ArrowLeft") || keys.has("a")) { s.vx = -3.5; s.facing = -1; }
        else if (keys.has("ArrowRight") || keys.has("d")) { s.vx = 3.5; s.facing = 1; }
        else s.vx *= 0.7;
        if ((keys.has("ArrowUp") || keys.has("w") || keys.has(" ")) && s.onGround) { s.vy = -9; s.onGround = false; }
        if (keys.has("z") || keys.has("x")) { if (s.attacking <= 0) s.attacking = 15; }

        s.vy += GRAVITY;
        s.px += s.vx; s.py += s.vy;
        s.onGround = false;

        // ground
        if (s.py >= GROUND_Y - 24) { s.py = GROUND_Y - 24; s.vy = 0; s.onGround = true; }

        // platforms
        s.platforms.forEach((p: Platform) => {
          if (s.vy > 0 && s.px + 12 > p.x && s.px - 12 < p.x + p.w && s.py + 24 >= p.y && s.py + 24 <= p.y + 10) {
            s.py = p.y - 24; s.vy = 0; s.onGround = true;
          }
        });

        // coins
        s.coins.forEach((coin: Coin) => {
          if (!coin.taken && Math.abs(s.px - coin.x) < 16 && Math.abs(s.py - coin.y) < 16) {
            coin.taken = true; s.score += 10; addParticles(coin.x, coin.y, "#ffd600", 6); playScore();
          }
        });

        // attack
        if (s.attacking > 0) {
          s.attacking--;
          const ax = s.px + s.facing * 28, ay = s.py;
          s.enemies.forEach((e: Enemy) => {
            if (e.hp > 0 && Math.abs(e.x - ax) < 24 && Math.abs(e.y - ay) < 24 && s.attacking === 10) {
              e.hp--; e.hit = 8; playHit();
              addParticles(e.x, e.y, "#ff5722", 8);
              if (e.hp <= 0) {
                s.score += e.type === "dragon" ? 200 : 50;
                s.xp += e.type === "dragon" ? 30 : 10;
                addParticles(e.x, e.y, e.type === "dragon" ? "#ff9100" : "#bbb", 20);
                if (s.xp >= s.level * 25) { s.xp = 0; s.level++; s.maxHp += 2; s.hp = s.maxHp; }
              }
            }
          });
        }

        // enemy AI
        s.enemies.forEach((e: Enemy) => {
          if (e.hp <= 0) return;
          if (e.hit > 0) e.hit--;
          if (e.type === "bat") {
            e.y += Math.sin(tick * 0.05 + e.x) * 1.5;
            if (Math.abs(e.x - s.px) < 300) e.x += Math.sign(s.px - e.x) * 1.2;
          } else if (e.type === "dragon") {
            e.x += e.dir * 1.5;
            if (tick % 60 === 0) e.dir *= -1;
          } else {
            e.x += e.dir * 0.8;
            if (Math.random() < 0.01) e.dir *= -1;
          }
          // damage player
          if (s.invuln <= 0 && Math.abs(e.x - s.px) < 18 && Math.abs(e.y - s.py) < 20) {
            s.hp -= e.type === "dragon" ? 3 : 1;
            s.invuln = 40;
            s.vy = -4;
            playHit();
            if (s.hp <= 0) {
              s.gameOver = true; setScore(s.score); setGameOver(true); playGameOver(); onGameOver(s.score);
            }
          }
        });

        if (s.invuln > 0) s.invuln--;
        s.camX += (s.px - W / 3 - s.camX) * 0.1;
        if (tick % 5 === 0) setScore(s.score);
      }

      // particles
      s.particles = s.particles.filter((p: Particle) => { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life--; return p.life > 0; });

      // ─── RENDER ───
      // sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1a0a2e"); sky.addColorStop(0.6, "#2d1458"); sky.addColorStop(1, "#0d0d0d");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

      // parallax mountains
      ctx.fillStyle = "#1a0e30";
      for (let i = 0; i < 8; i++) {
        const mx = (i * 120 - s.camX * 0.15) % (W + 200) - 100;
        ctx.beginPath(); ctx.moveTo(mx, H - 60); ctx.lineTo(mx + 60, H - 140 - i * 5); ctx.lineTo(mx + 120, H - 60); ctx.fill();
      }
      ctx.fillStyle = "#110a20";
      for (let i = 0; i < 10; i++) {
        const mx = (i * 90 - s.camX * 0.3) % (W + 180) - 90;
        ctx.beginPath(); ctx.moveTo(mx, H - 40); ctx.lineTo(mx + 45, H - 100 - i * 3); ctx.lineTo(mx + 90, H - 40); ctx.fill();
      }

      ctx.save(); ctx.translate(-s.camX, 0);

      // ground
      ctx.fillStyle = "#2d1b00"; ctx.fillRect(s.camX - 10, GROUND_Y, W + 20, H - GROUND_Y);
      ctx.fillStyle = "#3e2814"; ctx.fillRect(s.camX - 10, GROUND_Y, W + 20, 4);

      // platforms
      s.platforms.forEach((p: Platform) => {
        if (p.x + p.w < s.camX - 50 || p.x > s.camX + W + 50) return;
        ctx.fillStyle = "#5d4037"; ctx.fillRect(p.x, p.y, p.w, 8);
        ctx.fillStyle = "#795548"; ctx.fillRect(p.x, p.y, p.w, 3);
      });

      // coins
      s.coins.forEach((coin: Coin) => {
        if (coin.taken || coin.x < s.camX - 50 || coin.x > s.camX + W + 50) return;
        ctx.fillStyle = "#ffd600";
        ctx.beginPath(); ctx.arc(coin.x, coin.y, 6 + Math.sin(tick * 0.08) * 1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffab00"; ctx.fillRect(coin.x - 2, coin.y - 2, 4, 4);
      });

      // enemies
      s.enemies.forEach((e: Enemy) => {
        if (e.hp <= 0 || e.x < s.camX - 100 || e.x > s.camX + W + 100) return;
        ctx.save();
        if (e.hit > 0) ctx.globalAlpha = 0.5;
        if (e.type === "skeleton") {
          ctx.fillStyle = "#d4c4a8"; ctx.fillRect(e.x - 8, e.y - 4, 16, 20);
          ctx.fillStyle = "#a89880"; ctx.fillRect(e.x - 6, e.y + 16, 5, 8); ctx.fillRect(e.x + 1, e.y + 16, 5, 8);
          ctx.fillStyle = "#111"; ctx.fillRect(e.x - 5, e.y, 3, 4); ctx.fillRect(e.x + 2, e.y, 3, 4);
        } else if (e.type === "bat") {
          ctx.fillStyle = "#9c27b0";
          const wing = Math.sin(tick * 0.2) * 8;
          ctx.fillRect(e.x - 14 - wing, e.y + 2, 10, 4);
          ctx.fillRect(e.x + 4 + wing, e.y + 2, 10, 4);
          ctx.fillRect(e.x - 6, e.y - 4, 12, 12);
          ctx.fillStyle = "#f44"; ctx.fillRect(e.x - 3, e.y, 2, 2); ctx.fillRect(e.x + 1, e.y, 2, 2);
        } else {
          // dragon
          ctx.fillStyle = "#d32f2f"; ctx.fillRect(e.x - 20, e.y - 16, 40, 32);
          ctx.fillStyle = "#ff5722"; ctx.fillRect(e.x - 14, e.y - 8, 28, 20);
          ctx.fillStyle = "#ffd600"; ctx.fillRect(e.x - 10, e.y - 12, 4, 4); ctx.fillRect(e.x + 6, e.y - 12, 4, 4);
          // wings
          const wingY = Math.sin(tick * 0.06) * 6;
          ctx.fillStyle = "#b71c1c";
          ctx.fillRect(e.x - 30, e.y - 10 + wingY, 14, 8);
          ctx.fillRect(e.x + 16, e.y - 10 - wingY, 14, 8);
          // fire breath
          if (tick % 120 < 30 && Math.abs(e.x - s.px) < 200) {
            ctx.fillStyle = `rgba(255,${100 + Math.random() * 100},0,0.7)`;
            ctx.fillRect(e.x + e.dir * 24, e.y - 4, e.dir * 40, 8);
          }
        }
        // hp bar
        ctx.fillStyle = "#333"; ctx.fillRect(e.x - 12, e.y - e.h / 2 - 8, 24, 3);
        ctx.fillStyle = "#ef5350"; ctx.fillRect(e.x - 12, e.y - e.h / 2 - 8, 24 * (e.hp / e.maxHp), 3);
        ctx.restore();
      });

      // player
      ctx.save();
      if (s.invuln > 0 && tick % 3 === 0) ctx.globalAlpha = 0.3;
      ctx.fillStyle = "#4fc3f7"; ctx.fillRect(s.px - 8, s.py, 16, 24);
      // head
      ctx.fillStyle = "#81d4fa"; ctx.fillRect(s.px - 6, s.py - 8, 12, 10);
      // eyes
      ctx.fillStyle = "#fff"; ctx.fillRect(s.px + (s.facing > 0 ? 1 : -5), s.py - 5, 3, 3);
      // helmet
      ctx.fillStyle = "#9e9e9e"; ctx.fillRect(s.px - 7, s.py - 10, 14, 4);
      // sword
      if (s.attacking > 0) {
        ctx.fillStyle = "#e0e0e0";
        const swing = Math.sin((15 - s.attacking) / 15 * Math.PI) * 20;
        ctx.save(); ctx.translate(s.px + s.facing * 10, s.py + 4);
        ctx.rotate(s.facing * (-0.5 + swing * 0.03));
        ctx.fillRect(0, -2, s.facing * 22, 3);
        ctx.fillStyle = "#ffd600"; ctx.fillRect(0, -3, 3, 5);
        ctx.restore();
      } else {
        ctx.fillStyle = "#e0e0e0"; ctx.fillRect(s.px + s.facing * 8, s.py + 6, s.facing * 14, 2);
      }
      ctx.restore();

      // particles
      s.particles.forEach((p: Particle) => {
        ctx.globalAlpha = Math.min(1, p.life / 15);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      });
      ctx.globalAlpha = 1;

      ctx.restore();

      // HUD
      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, 0, W, 26);
      ctx.font = "bold 12px monospace"; ctx.fillStyle = "#ef5350";
      ctx.fillText(`♥ ${s.hp}/${s.maxHp}`, 8, 17);
      ctx.fillStyle = "#ffd600"; ctx.fillText(`XP ${s.xp}/${s.level * 25}  LV${s.level}`, 110, 17);
      ctx.fillStyle = "#fff"; ctx.fillText(`${s.score}pts`, W - 80, 17);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver, onGameOver, init]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[25/16] bg-black" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Arrow keys to move, UP to jump, Z/X to attack! ⚔️🐉</p>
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
