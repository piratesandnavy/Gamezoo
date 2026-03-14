import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 520, H = 400;

interface Building { x: number; h: number; w: number; color: string; windows: boolean; }
interface Car { x: number; y: number; lane: number; speed: number; color: string; w: number; }
interface Coin { x: number; y: number; collected: boolean; }
interface Particle { x: number; y: number; dx: number; dy: number; life: number; color: string; }

export default function StreetDashGame({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const keysRef = useRef(new Set<string>());
  const stateRef = useRef<any>(null);

  const reset = () => { stateRef.current = null; setScore(0); setGameOver(false); setStarted(false); };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!;
    const ctx = c.getContext("2d")!;
    const kd = (e: KeyboardEvent) => { keysRef.current.add(e.key); e.preventDefault(); };
    const ku = (e: KeyboardEvent) => keysRef.current.delete(e.key);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);

    const LANES = [H - 100, H - 70, H - 40];
    const ROAD_TOP = H - 130;

    if (!stateRef.current) {
      stateRef.current = {
        px: 60, py: LANES[1], lane: 1, speed: 3, distance: 0,
        score: 0, gameOver: false, tick: 0, jumping: false, jumpVel: 0,
        baseY: LANES[1], cars: [] as Car[], coins: [] as Coin[],
        buildings: [] as Building[], particles: [] as Particle[],
        skyOffset: 0, roadMarkOffset: 0, nitro: 0, invincible: 0,
        combo: 0, comboTimer: 0, screenShake: 0,
      };
      // Initial buildings
      let bx = 0;
      while (bx < W + 200) {
        const w = 30 + Math.random() * 60;
        const h = 60 + Math.random() * 120;
        const colors = ["#37474f", "#455a64", "#546e7a", "#263238", "#424242"];
        stateRef.current.buildings.push({ x: bx, h, w, color: colors[Math.floor(Math.random() * colors.length)], windows: Math.random() > 0.3 });
        bx += w + 2;
      }
    }
    const s = stateRef.current;

    const addParticle = (x: number, y: number, n: number, color: string) => {
      for (let i = 0; i < n; i++)
        s.particles.push({ x, y, dx: (Math.random() - 0.5) * 5, dy: -Math.random() * 4, life: 20 + Math.random() * 20, color });
    };

    let raf: number;
    const loop = () => {
      s.tick++;
      const keys = keysRef.current;

      if (!s.gameOver) {
        s.speed = 3 + s.distance / 5000;
        const spd = s.speed + (s.nitro > 0 ? 3 : 0);

        // Lane switching
        if (keys.has("ArrowUp") || keys.has("w")) {
          if (s.lane > 0 && !s.jumping) { s.lane--; keys.delete("ArrowUp"); keys.delete("w"); }
        }
        if (keys.has("ArrowDown") || keys.has("s")) {
          if (s.lane < 2 && !s.jumping) { s.lane++; keys.delete("ArrowDown"); keys.delete("s"); }
        }
        // Jump
        if ((keys.has(" ") || keys.has("ArrowUp")) && !s.jumping) {
          // only jump if key held differently
        }
        if (keys.has("z") && !s.jumping) {
          s.jumping = true;
          s.jumpVel = -8;
        }

        // Target Y
        const targetY = LANES[s.lane];
        s.baseY += (targetY - s.baseY) * 0.2;

        // Jump physics
        if (s.jumping) {
          s.jumpVel += 0.5;
          s.py = s.baseY + s.jumpVel * 2;
          if (s.py >= s.baseY) { s.py = s.baseY; s.jumping = false; s.jumpVel = 0; }
        } else {
          s.py = s.baseY;
        }

        s.distance += spd;
        s.roadMarkOffset = (s.roadMarkOffset + spd) % 40;

        // Timers
        if (s.nitro > 0) s.nitro--;
        if (s.invincible > 0) s.invincible--;
        if (s.screenShake > 0) s.screenShake--;
        if (s.comboTimer > 0) { s.comboTimer--; if (s.comboTimer <= 0) s.combo = 0; }

        // Spawn cars
        if (s.tick % Math.max(30, 80 - Math.floor(s.distance / 1000)) === 0) {
          const lane = Math.floor(Math.random() * 3);
          const colors = ["#e53935", "#1e88e5", "#fdd835", "#43a047", "#8e24aa", "#ff6d00"];
          s.cars.push({
            x: W + 20, y: LANES[lane],
            lane, speed: 1 + Math.random() * 2,
            color: colors[Math.floor(Math.random() * colors.length)],
            w: 30 + Math.random() * 15,
          });
        }

        // Spawn coins
        if (s.tick % 50 === 0) {
          const lane = Math.floor(Math.random() * 3);
          s.coins.push({ x: W + 20, y: LANES[lane] - 15, collected: false });
        }

        // Move cars
        s.cars.forEach((car: Car) => { car.x -= spd + car.speed; });
        s.cars = s.cars.filter((car: Car) => car.x > -60);

        // Move coins
        s.coins.forEach((coin: Coin) => { coin.x -= spd; });
        s.coins = s.coins.filter((coin: Coin) => coin.x > -20 && !coin.collected);

        // Collision with cars
        if (s.invincible <= 0) {
          for (const car of s.cars) {
            if (Math.abs(car.y - s.py) < 15 && s.px + 12 > car.x - car.w / 2 && s.px - 12 < car.x + car.w / 2 && !s.jumping) {
              s.gameOver = true;
              addParticle(s.px, s.py, 30, "#ff5252");
              s.screenShake = 15;
              setScore(s.score);
              setGameOver(true);
              playGameOver();
              onGameOver(s.score);
              break;
            }
          }
        }

        // Coin collection
        s.coins.forEach((coin: Coin) => {
          if (!coin.collected && Math.hypot(coin.x - s.px, coin.y - s.py) < 18) {
            coin.collected = true;
            s.score += 50 * (1 + s.combo);
            s.combo++;
            s.comboTimer = 90;
            addParticle(coin.x, coin.y, 8, "#ffd740");
            playScore();
          }
        });

        // Buildings scroll
        s.buildings.forEach((b: Building) => { b.x -= spd * 0.3; });
        if (s.buildings.length > 0 && s.buildings[0].x + s.buildings[0].w < 0) {
          s.buildings.shift();
          const last = s.buildings[s.buildings.length - 1];
          const w = 30 + Math.random() * 60;
          const h = 60 + Math.random() * 120;
          const colors = ["#37474f", "#455a64", "#546e7a", "#263238", "#424242"];
          s.buildings.push({ x: last.x + last.w + 2, h, w, color: colors[Math.floor(Math.random() * colors.length)], windows: Math.random() > 0.3 });
        }

        // Score
        s.score += Math.floor(spd * 0.5);

        // Particles
        s.particles.forEach((p: Particle) => { p.x += p.dx; p.y += p.dy; p.dy += 0.15; p.life--; });
        s.particles = s.particles.filter((p: Particle) => p.life > 0);

        if (s.tick % 6 === 0) setScore(s.score);
      }

      // ── RENDER ──
      ctx.save();
      if (s.screenShake > 0) ctx.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5);

      // Sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, ROAD_TOP);
      skyGrad.addColorStop(0, "#1a237e");
      skyGrad.addColorStop(0.5, "#283593");
      skyGrad.addColorStop(1, "#e65100");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, ROAD_TOP);

      // Sun/moon
      const sunGrad = ctx.createRadialGradient(W - 80, 60, 5, W - 80, 60, 40);
      sunGrad.addColorStop(0, "#fff9c4");
      sunGrad.addColorStop(0.3, "#ff8f00");
      sunGrad.addColorStop(1, "rgba(255,143,0,0)");
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(W - 80, 60, 40, 0, Math.PI * 2);
      ctx.fill();

      // Buildings (skyline)
      s.buildings.forEach((b: Building) => {
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, ROAD_TOP - b.h, b.w, b.h);
        // Windows
        if (b.windows) {
          for (let wy = ROAD_TOP - b.h + 8; wy < ROAD_TOP - 5; wy += 14) {
            for (let wx = b.x + 5; wx < b.x + b.w - 5; wx += 10) {
              ctx.fillStyle = Math.random() > 0.3 ? "#fff9c4" : "#333";
              ctx.fillRect(wx, wy, 5, 7);
            }
          }
        }
      });

      // Road
      ctx.fillStyle = "#333";
      ctx.fillRect(0, ROAD_TOP, W, H - ROAD_TOP);
      // Sidewalk
      ctx.fillStyle = "#616161";
      ctx.fillRect(0, ROAD_TOP, W, 12);
      // Lane markings
      ctx.fillStyle = "#9e9e9e";
      for (let i = 0; i < 2; i++) {
        const ly = ROAD_TOP + 30 + i * 30;
        for (let x = -s.roadMarkOffset; x < W; x += 40) {
          ctx.fillRect(x, ly, 20, 2);
        }
      }

      // Coins
      s.coins.forEach((coin: Coin) => {
        if (coin.collected) return;
        ctx.fillStyle = "#ffd740";
        ctx.shadowColor = "#ffd740";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(coin.x, coin.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ff8f00";
        ctx.font = "bold 9px monospace";
        ctx.textAlign = "center";
        ctx.fillText("$", coin.x, coin.y + 3);
      });

      // Cars
      s.cars.forEach((car: Car) => {
        // Shadow
        ctx.fillStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath();
        ctx.ellipse(car.x, car.y + 8, car.w / 2, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        // Body
        ctx.fillStyle = car.color;
        ctx.beginPath();
        ctx.roundRect(car.x - car.w / 2, car.y - 10, car.w, 16, 3);
        ctx.fill();
        // Roof
        ctx.fillStyle = car.color;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.roundRect(car.x - car.w / 4, car.y - 16, car.w / 2, 8, 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        // Windshield
        ctx.fillStyle = "rgba(100,200,255,0.5)";
        ctx.fillRect(car.x + car.w / 4 - 3, car.y - 14, 6, 6);
        // Taillights
        ctx.fillStyle = "#f44336";
        ctx.fillRect(car.x + car.w / 2 - 2, car.y - 6, 3, 3);
        ctx.fillRect(car.x + car.w / 2 - 2, car.y + 1, 3, 3);
      });

      // Player (runner)
      ctx.save();
      ctx.translate(s.px, s.py);
      if (s.invincible > 0 && s.tick % 4 < 2) { ctx.globalAlpha = 0.5; }
      // Shadow
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath();
      ctx.ellipse(0, 8, 8, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      // Body
      ctx.fillStyle = "#42a5f5";
      ctx.fillRect(-5, -15, 10, 18);
      // Head
      ctx.fillStyle = "#ffcc80";
      ctx.beginPath();
      ctx.arc(0, -20, 7, 0, Math.PI * 2);
      ctx.fill();
      // Hair
      ctx.fillStyle = "#5d4037";
      ctx.beginPath();
      ctx.arc(0, -24, 6, Math.PI, Math.PI * 2);
      ctx.fill();
      // Legs (animated)
      const legAngle = Math.sin(s.tick * 0.3) * 0.5;
      ctx.strokeStyle = "#1565c0";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-2, 3);
      ctx.lineTo(-2 + Math.sin(legAngle) * 8, 12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2, 3);
      ctx.lineTo(2 - Math.sin(legAngle) * 8, 12);
      ctx.stroke();
      // Arms (animated)
      ctx.strokeStyle = "#ffcc80";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, -10);
      ctx.lineTo(-5 - Math.sin(legAngle) * 6, -2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(5, -10);
      ctx.lineTo(5 + Math.sin(legAngle) * 6, -2);
      ctx.stroke();
      ctx.restore();

      // Particles
      s.particles.forEach((p: Particle) => {
        ctx.globalAlpha = p.life / 30;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // HUD
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, W, 28);
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = "#fff";
      ctx.fillText(`${Math.floor(s.distance)}m`, 8, 19);
      if (s.combo > 1) {
        ctx.fillStyle = "#ffd740";
        ctx.fillText(`${s.combo}x COMBO`, 120, 19);
      }
      ctx.textAlign = "right";
      ctx.fillStyle = "#aaa";
      ctx.fillText(`${s.score}pts`, W - 8, 19);

      ctx.restore();

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[13/10] bg-black" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">↑↓ switch lanes, Z to jump. Dodge traffic & collect coins! 🏃</p>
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
