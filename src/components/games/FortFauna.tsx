import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCoin, playGameOver, playHit, playScore, playShoot } from "@/lib/game-sounds";

const W = 500, H = 300, LANES = 5, CELL = 50;

interface Unit { lane: number; col: number; type: "archer" | "shield" | "mage"; hp: number; cooldown: number }
interface Enemy { lane: number; x: number; hp: number; speed: number; type: "goblin" | "troll"; slowed: number }
interface Arrow { lane: number; x: number; dmg: number; magic: boolean }

export default function FortFauna({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const s = useRef({
    units: [] as Unit[], enemies: [] as Enemy[], arrows: [] as Arrow[],
    gold: 80, score: 0, wave: 0, timer: 0, over: false, selected: "archer" as "archer" | "shield" | "mage"
  });

  const reset = () => {
    s.current = { units: [], enemies: [], arrows: [], gold: 80, score: 0, wave: 0, timer: 0, over: false, selected: "archer" };
    savedRef.current = false; playScore(); setScore(0); setGameOver(false); setStarted(false); startRef.current = Date.now();
  };

  useEffect(() => {
    if (!started || gameOver) return;
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const st = s.current;
    const rect = () => c.getBoundingClientRect();
    const gx = 80;

    const onClick = (e: MouseEvent) => {
      const r = rect(); const mx = (e.clientX - r.left) * (W / r.width); const my = (e.clientY - r.top) * (H / r.height);
      // collect gold drops (gold auto-generates)
      if (my < 28) {
        if (mx < 80) st.selected = "archer";
        else if (mx < 160) st.selected = "shield";
        else if (mx < 240) st.selected = "mage";
        return;
      }
      const col = Math.floor((mx - gx) / CELL);
      const lane = Math.floor((my - 28) / CELL);
      if (col < 0 || col > 7 || lane < 0 || lane >= LANES) return;
      const cost = st.selected === "archer" ? 40 : st.selected === "shield" ? 25 : 60;
      if (st.gold < cost || st.units.some(u => u.lane === lane && u.col === col)) return;
      st.gold -= cost;
      st.units.push({ lane, col, type: st.selected, hp: st.selected === "shield" ? 5 : 2, cooldown: 0 });
    };
    c.addEventListener("click", onClick);

    let raf: number;
    const loop = () => {
      st.timer++;
      st.gold += 0.05; // passive gold

      const spawnRate = Math.max(50, 160 - st.wave * 12);
      if (st.timer % spawnRate === 0) {
        const lane = Math.floor(Math.random() * LANES);
        const isTroll = Math.random() < 0.2 + st.wave * 0.03;
        st.enemies.push({ lane, x: W + 10, hp: isTroll ? 4 + st.wave : 2 + Math.floor(st.wave / 2), speed: isTroll ? 0.2 : 0.4, type: isTroll ? "troll" : "goblin", slowed: 0 });
        if (st.timer % (spawnRate * 4) === 0) st.wave++;
      }

      // units shoot
      st.units.forEach(u => {
        u.cooldown--;
        if (u.type === "archer" && u.cooldown <= 0 && st.enemies.some(e => e.lane === u.lane && e.x > gx + u.col * CELL)) {
          st.arrows.push({ lane: u.lane, x: gx + u.col * CELL + CELL, dmg: 1, magic: false }); u.cooldown = 40;
        }
        if (u.type === "mage" && u.cooldown <= 0 && st.enemies.some(e => e.lane === u.lane && e.x > gx + u.col * CELL)) {
          st.arrows.push({ lane: u.lane, x: gx + u.col * CELL + CELL, dmg: 2, magic: true }); u.cooldown = 70;
        }
      });

      st.arrows.forEach(a => a.x += 3.5);
      st.arrows = st.arrows.filter(a => {
        if (a.x > W) return false;
        const hit = st.enemies.find(e => e.lane === a.lane && Math.abs(e.x - a.x) < 15);
        if (hit) { hit.hp -= a.dmg; if (a.magic) hit.slowed = 60; return false; }
        return true;
      });

      st.enemies.forEach(e => {
        const spd = e.slowed > 0 ? e.speed * 0.3 : e.speed;
        if (e.slowed > 0) e.slowed--;
        const blocker = st.units.find(u => u.lane === e.lane && Math.abs(gx + u.col * CELL + CELL / 2 - e.x) < 15);
        if (blocker) { e.x = gx + blocker.col * CELL + CELL / 2 + 15; if (st.timer % 25 === 0) blocker.hp--; }
        else e.x -= spd;
      });

      st.units = st.units.filter(u => u.hp > 0);
      const killed = st.enemies.filter(e => e.hp <= 0).length;
      st.score += killed * 40; st.gold += killed * 10; if (killed) playScore(); setScore(st.score);
      st.enemies = st.enemies.filter(e => e.hp > 0);

      if (st.enemies.some(e => e.x < gx - 10) && !st.over) {
        st.over = true; playGameOver(); setGameOver(true);
        if (!savedRef.current) { savedRef.current = true; onGameOver(st.score, Math.floor((Date.now() - startRef.current) / 1000)); }
      }

      // draw
      ctx.fillStyle = "#3e2723"; ctx.fillRect(0, 0, W, H);
      for (let l = 0; l < LANES; l++) {
        ctx.fillStyle = l % 2 === 0 ? "#5d4037" : "#4e342e";
        ctx.fillRect(gx, 28 + l * CELL, 8 * CELL, CELL);
      }
      // toolbar
      ctx.fillStyle = "#1b0f0a"; ctx.fillRect(0, 0, W, 26);
      [{ t: "archer", e: "🏹", c: 40 }, { t: "shield", e: "🛡️", c: 25 }, { t: "mage", e: "🧙", c: 60 }].forEach(({ t, e, c: cost }, i) => {
        ctx.fillStyle = st.selected === t ? "rgba(255,215,0,0.3)" : "transparent"; ctx.fillRect(i * 80, 0, 78, 26);
        ctx.font = "13px sans-serif"; ctx.fillText(`${e}${cost}`, i * 80 + 8, 18);
      });
      ctx.fillStyle = "#ffd600"; ctx.font = "bold 12px monospace"; ctx.fillText(`💰${Math.floor(st.gold)}`, W - 80, 17);

      st.units.forEach(u => {
        ctx.font = "20px sans-serif";
        ctx.fillText(u.type === "archer" ? "🏹" : u.type === "shield" ? "🛡️" : "🧙", gx + u.col * CELL + 13, 28 + u.lane * CELL + 33);
      });
      st.enemies.forEach(e => {
        ctx.font = "20px sans-serif";
        ctx.fillText(e.type === "troll" ? "👹" : e.slowed > 0 ? "🥶" : "👺", e.x - 10, 28 + e.lane * CELL + 33);
      });
      st.arrows.forEach(a => {
        ctx.fillStyle = a.magic ? "#ce93d8" : "#ffcc80";
        ctx.beginPath(); ctx.arc(a.x, 28 + a.lane * CELL + CELL / 2, a.magic ? 5 : 3, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = "#fff"; ctx.font = "bold 11px monospace";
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
          <p className="text-muted-foreground text-sm">Place archers, shields & mages to defend your fort from invaders! 👹</p>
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
