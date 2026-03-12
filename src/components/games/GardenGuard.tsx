import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playScore, playShoot } from "@/lib/game-sounds";

const W = 500, H = 300, LANES = 5, CELL = 50;

interface Plant { lane: number; col: number; type: "shooter" | "wall" | "freeze"; hp: number; cooldown: number }
interface Zombie { lane: number; x: number; hp: number; speed: number; frozen: number }
interface Bullet { lane: number; x: number; type: "normal" | "freeze" }
interface Sun { x: number; y: number; vy: number; collected: boolean }

export default function GardenGuard({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    plants: [] as Plant[], zombies: [] as Zombie[], bullets: [] as Bullet[], suns: [] as Sun[],
    energy: 100, score: 0, wave: 0, timer: 0, over: false, selected: "shooter" as "shooter" | "wall" | "freeze",
  });

  const reset = () => {
    s.current = { plants: [], zombies: [], bullets: [], suns: [], energy: 100, score: 0, wave: 0, timer: 0, over: false, selected: "shooter" };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();
    const gridX = 80;

    const onClick = (e: MouseEvent) => {
      const r = rect(); const mx = (e.clientX - r.left) * (W / r.width); const my = (e.clientY - r.top) * (H / r.height);
      // collect suns
      st.suns.forEach(sun => {
        if (!sun.collected && Math.hypot(mx - sun.x, my - sun.y) < 18) { sun.collected = true; st.energy += 25; }
      });
      // select plant type
      if (my < 30) {
        if (mx < 80) st.selected = "shooter";
        else if (mx < 160) st.selected = "wall";
        else if (mx < 240) st.selected = "freeze";
        return;
      }
      // place plant
      const col = Math.floor((mx - gridX) / CELL);
      const lane = Math.floor((my - 30) / CELL);
      if (col < 0 || col > 7 || lane < 0 || lane >= LANES) return;
      const cost = st.selected === "shooter" ? 50 : st.selected === "wall" ? 25 : 75;
      if (st.energy < cost) return;
      if (st.plants.some(p => p.lane === lane && p.col === col)) return;
      st.energy -= cost;
      st.plants.push({ lane, col, type: st.selected, hp: st.selected === "wall" ? 4 : 2, cooldown: 0 });
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.timer++;
      // spawn zombies
      const spawnRate = Math.max(60, 180 - st.wave * 15);
      if (st.timer % spawnRate === 0) {
        const lane = Math.floor(Math.random() * LANES);
        st.zombies.push({ lane, x: W + 10, hp: 2 + Math.floor(st.wave / 3), speed: 0.3 + Math.random() * 0.2, frozen: 0 });
        if (st.timer % (spawnRate * 3) === 0) st.wave++;
      }
      // spawn suns
      if (st.timer % 120 === 0) st.suns.push({ x: 40 + Math.random() * (W - 80), y: -10, vy: 0.5, collected: false });
      st.suns.forEach(sun => { if (!sun.collected) sun.y += sun.vy; });
      st.suns = st.suns.filter(sun => !sun.collected && sun.y < H + 20);

      // plant shooting
      st.plants.forEach(p => {
        p.cooldown--;
        if (p.type === "shooter" && p.cooldown <= 0 && st.zombies.some(z => z.lane === p.lane && z.x > gridX + p.col * CELL)) {
          playShoot(); st.bullets.push({ lane: p.lane, x: gridX + p.col * CELL + CELL, type: "normal" });
          p.cooldown = 50;
        }
        if (p.type === "freeze" && p.cooldown <= 0 && st.zombies.some(z => z.lane === p.lane && z.x > gridX + p.col * CELL)) {
          playShoot(); st.bullets.push({ lane: p.lane, x: gridX + p.col * CELL + CELL, type: "freeze" });
          p.cooldown = 80;
        }
      });

      // bullets
      st.bullets.forEach(b => b.x += 3);
      st.bullets = st.bullets.filter(b => {
        if (b.x > W) return false;
        const hit = st.zombies.find(z => z.lane === b.lane && Math.abs(z.x - b.x) < 15);
        if (hit) { hit.hp--; if (b.type === "freeze") hit.frozen = 90; return false; }
        return true;
      });

      // zombies
      st.zombies.forEach(z => {
        if (z.frozen > 0) { z.frozen--; z.x -= z.speed * 0.3; }
        else z.x -= z.speed;
        // eat plants
        const plant = st.plants.find(p => p.lane === z.lane && Math.abs(gridX + p.col * CELL + CELL / 2 - z.x) < 15);
        if (plant) { z.x = gridX + plant.col * CELL + CELL / 2 + 15; if (st.timer % 30 === 0) plant.hp--; }
      });
      st.plants = st.plants.filter(p => p.hp > 0);
      const killed = st.zombies.filter(z => z.hp <= 0).length;
      st.score += killed * 50; if (killed) playScore(); setScore(st.score);
      st.zombies = st.zombies.filter(z => z.hp > 0);

      // game over check
      if (st.zombies.some(z => z.x < gridX - 10) && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      // draw
      ctx.fillStyle = "#2d5a27"; ctx.fillRect(0, 0, W, H);
      // grid
      for (let l = 0; l < LANES; l++) {
        ctx.fillStyle = l % 2 === 0 ? "#3a7d32" : "#2d6a25";
        ctx.fillRect(gridX, 30 + l * CELL, 8 * CELL, CELL);
        for (let c2 = 0; c2 <= 8; c2++) { ctx.strokeStyle = "rgba(0,0,0,0.1)"; ctx.strokeRect(gridX + c2 * CELL, 30 + l * CELL, CELL, CELL); }
      }
      // toolbar
      ctx.fillStyle = "#1a3a15"; ctx.fillRect(0, 0, W, 28);
      const types = [{ t: "shooter", e: "🌻", c: 50 }, { t: "wall", e: "🥜", c: 25 }, { t: "freeze", e: "❄️", c: 75 }];
      types.forEach(({ t, e, c: cost }, i) => {
        ctx.fillStyle = st.selected === t ? "rgba(255,255,0,0.3)" : "transparent"; ctx.fillRect(i * 80, 0, 78, 28);
        ctx.font = "14px sans-serif"; ctx.fillText(`${e}${cost}`, i * 80 + 8, 19);
      });
      ctx.fillStyle = "#ffd600"; ctx.font = "bold 12px monospace"; ctx.fillText(`☀️${st.energy}`, W - 70, 18);
      // plants
      st.plants.forEach(p => {
        ctx.font = "22px sans-serif";
        const emoji = p.type === "shooter" ? "🌻" : p.type === "wall" ? "🥜" : "❄️";
        ctx.fillText(emoji, gridX + p.col * CELL + 12, 30 + p.lane * CELL + 35);
      });
      // zombies
      st.zombies.forEach(z => {
        ctx.font = "22px sans-serif";
        ctx.fillText(z.frozen > 0 ? "🥶" : "🧟", z.x - 11, 30 + z.lane * CELL + 35);
      });
      // bullets
      st.bullets.forEach(b => {
        ctx.fillStyle = b.type === "freeze" ? "#80deea" : "#ffeb3b";
        ctx.beginPath(); ctx.arc(b.x, 30 + b.lane * CELL + CELL / 2, 4, 0, Math.PI * 2); ctx.fill();
      });
      // suns
      st.suns.forEach(sun => { if (!sun.collected) { ctx.font = "18px sans-serif"; ctx.fillText("☀️", sun.x - 9, sun.y + 6); } });
      // HUD
      ctx.fillStyle = "#fff"; ctx.font = "bold 12px monospace";
      ctx.fillText(`Score: ${st.score} | Wave ${st.wave + 1}`, 10, H - 6);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); c.removeEventListener("click", onClick); };
  }, [started, gameOver, onGameOver]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border bg-background w-full max-w-[600px] aspect-[5/3]" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Click toolbar to select, click grid to plant! Defend against zombies 🧟</p>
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
