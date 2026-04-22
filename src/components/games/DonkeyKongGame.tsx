import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyBadge from "@/components/games/DifficultyBadge";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import { playJump, playHit, playVictory, playGameOver } from "@/lib/game-sounds";

const COLS = 10, ROWS = 12;
const TILE = 36; // logical tile size for canvas render
const W = COLS * TILE;
const H = ROWS * TILE;

interface Barrel { x: number; y: number; id: number; }

export default function DonkeyKongGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [started, setStarted] = useState(false);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");
  const difficulty = useDifficulty(score, baseDifficulty);

  // Mutable refs avoid React-state churn inside the RAF loop
  const pRef = useRef({ x: 1, y: ROWS - 1, prevPlatformY: ROWS - 1 });
  const barrelsRef = useRef<Barrel[]>([]);
  const nextIdRef = useRef(0);
  const jumpingRef = useRef(false);
  const tickRef = useRef(0);

  const platforms: Array<[number, number, number]> = [
    [0, ROWS - 1, COLS],
    [2, ROWS - 4, COLS - 2],
    [0, ROWS - 7, COLS - 2],
    [2, ROWS - 10, COLS - 2],
  ];
  const isPlat = (x: number, y: number) =>
    platforms.some(([px2, py2, w]) => y === py2 && x >= px2 && x < px2 + w);

  // Award score ONLY when player lands on a higher platform (not on every jump press)
  const awardClimbIfNeeded = useCallback(() => {
    const p = pRef.current;
    if (isPlat(p.x, p.y) && p.y < p.prevPlatformY) {
      const climbed = p.prevPlatformY - p.y;
      p.prevPlatformY = p.y;
      setScore((s) => s + 10 * climbed);
    }
  }, []);

  const tryJump = useCallback(() => {
    if (gameOver || !started) return;
    if (jumpingRef.current) return;
    jumpingRef.current = true;
    playJump();
    const p = pRef.current;
    p.y -= 3;
    setTimeout(() => {
      if (!isPlat(p.x, p.y)) {
        p.y += 3;
      }
      awardClimbIfNeeded();
      jumpingRef.current = false;
    }, 300);
  }, [gameOver, started, awardClimbIfNeeded]);

  // Keyboard
  useEffect(() => {
    if (!started || gameOver) return;
    const handler = (e: KeyboardEvent) => {
      const p = pRef.current;
      if (e.key === "ArrowLeft" && p.x > 0) p.x--;
      if (e.key === "ArrowRight" && p.x < COLS - 1) p.x++;
      if (e.key === "ArrowUp" || e.key === " ") tryJump();
      if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(e.key)) e.preventDefault();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [started, gameOver, tryJump]);

  // Barrel spawn + movement loop
  useEffect(() => {
    if (!started || gameOver) return;
    const barrelSpeed = Math.max(120, 300 / difficulty.speedMultiplier);
    const spawnRate = Math.max(500, 1500 / difficulty.speedMultiplier);
    const moveInt = setInterval(() => {
      barrelsRef.current = barrelsRef.current
        .map((b) => ({ ...b, y: b.y + 1 }))
        .filter((b) => b.y < ROWS);
      const p = pRef.current;
      if (barrelsRef.current.some((b) => b.x === p.x && b.y === p.y)) {
        playHit();
        setGameOver(true);
      }
    }, barrelSpeed);
    const spawnInt = setInterval(() => {
      barrelsRef.current.push({
        x: 5 + Math.floor(Math.random() * 3),
        y: 0,
        id: nextIdRef.current++,
      });
    }, spawnRate);
    return () => {
      clearInterval(moveInt);
      clearInterval(spawnInt);
    };
  }, [started, gameOver, difficulty.speedMultiplier]);

  // Reach the top → win
  useEffect(() => {
    if (!started || gameOver) return;
    const checkInt = setInterval(() => {
      if (pRef.current.y <= 1) {
        playVictory();
        setScore((s) => s + 500);
        setGameOver(true);
      }
    }, 200);
    return () => clearInterval(checkInt);
  }, [started, gameOver]);

  // RAF render loop — pixel-art canvas
  useEffect(() => {
    if (!started) return;
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    let raf = 0;

    const draw = () => {
      tickRef.current++;
      const t = tickRef.current;

      // Background gradient (deep brown → near-black)
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#1a0e08");
      bg.addColorStop(1, "#0a0604");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle scanlines for retro feel
      ctx.fillStyle = "rgba(255,180,80,0.035)";
      for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);

      // Girders (DK palette)
      platforms.forEach(([px, py, w]) => {
        const yPx = py * TILE;
        const xPx = px * TILE;
        const wPx = w * TILE;
        // base girder
        ctx.fillStyle = "#5a3a1a";
        ctx.fillRect(xPx, yPx + TILE - 12, wPx, 8);
        // highlight top
        ctx.fillStyle = "#c9871f";
        ctx.fillRect(xPx, yPx + TILE - 12, wPx, 2);
        // bolts
        ctx.fillStyle = "#3a2410";
        for (let bx = xPx + 6; bx < xPx + wPx - 4; bx += 14) {
          ctx.fillRect(bx, yPx + TILE - 8, 2, 2);
        }
      });

      // Ladders (decorative — between platforms)
      ctx.fillStyle = "#c9871f";
      [
        [1 * TILE + TILE / 2, (ROWS - 4) * TILE, (ROWS - 1) * TILE],
        [(COLS - 2) * TILE + TILE / 2, (ROWS - 7) * TILE, (ROWS - 4) * TILE],
        [1 * TILE + TILE / 2, (ROWS - 10) * TILE, (ROWS - 7) * TILE],
      ].forEach(([lx, y1, y2]) => {
        ctx.fillRect(lx - 8, y1, 2, y2 - y1);
        ctx.fillRect(lx + 6, y1, 2, y2 - y1);
        for (let ry = y1 + 6; ry < y2; ry += 8) {
          ctx.fillRect(lx - 8, ry, 16, 2);
        }
      });

      // Ape (top of screen)
      const apeX = 5 * TILE;
      const apeY = 0;
      ctx.fillStyle = "#3d2817";
      ctx.fillRect(apeX + 4, apeY + 6, 28, 24);
      ctx.fillStyle = "#5a3a1a";
      ctx.fillRect(apeX + 8, apeY + 12, 20, 14);
      ctx.fillStyle = "#fff";
      ctx.fillRect(apeX + 10, apeY + 14, 4, 4);
      ctx.fillRect(apeX + 22, apeY + 14, 4, 4);
      ctx.fillStyle = "#ef5350";
      ctx.fillRect(apeX + 11, apeY + 15, 2, 2);
      ctx.fillRect(apeX + 23, apeY + 15, 2, 2);

      // Barrels — animated rotation
      barrelsRef.current.forEach((b) => {
        const bx = b.x * TILE + TILE / 2;
        const by = b.y * TILE + TILE / 2;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate((t * 0.15 + b.id) % (Math.PI * 2));
        // body
        ctx.fillStyle = "#a85820";
        ctx.fillRect(-12, -10, 24, 20);
        // staves
        ctx.fillStyle = "#3a2410";
        ctx.fillRect(-12, -7, 24, 2);
        ctx.fillRect(-12, 5, 24, 2);
        // bands
        ctx.fillStyle = "#c9871f";
        ctx.fillRect(-12, -10, 2, 20);
        ctx.fillRect(10, -10, 2, 20);
        ctx.restore();
      });

      // Player — 2-frame walk
      const p = pRef.current;
      const px = p.x * TILE + TILE / 2;
      const py = p.y * TILE + TILE / 2;
      const walkFrame = jumpingRef.current ? 0 : Math.floor(t / 8) % 2;
      // body (red overalls)
      ctx.fillStyle = "#ef5350";
      ctx.fillRect(px - 8, py - 6, 16, 12);
      // head
      ctx.fillStyle = "#ffd6a5";
      ctx.fillRect(px - 6, py - 14, 12, 8);
      // hat
      ctx.fillStyle = "#c62828";
      ctx.fillRect(px - 7, py - 16, 14, 3);
      ctx.fillRect(px - 4, py - 18, 8, 2);
      // legs (alternating)
      ctx.fillStyle = "#1565c0";
      if (walkFrame === 0) {
        ctx.fillRect(px - 7, py + 6, 5, 6);
        ctx.fillRect(px + 2, py + 6, 5, 6);
      } else {
        ctx.fillRect(px - 6, py + 6, 5, 8);
        ctx.fillRect(px + 1, py + 6, 5, 4);
      }
      // eye
      ctx.fillStyle = "#000";
      ctx.fillRect(px - 1, py - 11, 2, 2);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [started]);

  useEffect(() => {
    if (gameOver && !savedRef.current) {
      savedRef.current = true;
      onGameOver(score, Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [gameOver, score, onGameOver]);

  const restart = () => {
    savedRef.current = false;
    startRef.current = Date.now();
    pRef.current = { x: 1, y: ROWS - 1, prevPlatformY: ROWS - 1 };
    barrelsRef.current = [];
    jumpingRef.current = false;
    setScore(0);
    setGameOver(false);
    setStarted(true);
  };

  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[11rem] leading-none animate-float">🛢️</p>
        <p className="font-display text-4xl text-foreground">BARREL DASH</p>
        <p className="text-sm text-muted-foreground">Dodge barrels and climb to the top! Arrows to move, ↑ to jump.</p>
        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />
        <button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">CLIMB!</button>
        <p className="text-xs text-muted-foreground/70 max-w-sm mx-auto">⚡ Barrels get faster and more frequent as you score!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full w-full gap-2">
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-4 py-2 text-sm flex-shrink-0">
        <span className="font-display text-secondary">🛢️ BARREL DASH</span>
        <DifficultyBadge difficulty={difficulty} />
        <span className="font-display text-neon-yellow">🏆 {score}</span>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="rounded-lg border border-border/30 max-h-full"
          style={{ aspectRatio: `${COLS}/${ROWS}`, height: "100%", maxWidth: "100%", imageRendering: "pixelated" }}
        />
      </div>
      <div className="flex gap-2 justify-center flex-shrink-0">
        <button
          onClick={() => {
            if (gameOver || !started) return;
            pRef.current.x = Math.max(0, pRef.current.x - 1);
          }}
          className="rounded bg-muted px-4 py-2 font-bold touch-none"
        >
          ←
        </button>
        <button
          onClick={tryJump}
          className="rounded bg-primary px-4 py-2 text-primary-foreground font-display text-sm touch-none"
        >
          JUMP
        </button>
        <button
          onClick={() => {
            if (gameOver || !started) return;
            pRef.current.x = Math.min(COLS - 1, pRef.current.x + 1);
          }}
          className="rounded bg-muted px-4 py-2 font-bold touch-none"
        >
          →
        </button>
      </div>
      {gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-3">
          <p className={`font-display text-xl ${pRef.current.y <= 1 ? "text-neon-green" : "text-destructive"}`}>
            {pRef.current.y <= 1 ? "RESCUED!" : "GAME OVER"}
          </p>
          <p className="text-muted-foreground">
            Score: <span className="text-neon-yellow font-display">{score}</span>
          </p>
          <button onClick={restart} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">
            TRY AGAIN
          </button>
        </motion.div>
      )}
    </div>
  );
}
