import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver, playHit, playScore } from "@/lib/game-sounds";

const W = 480, H = 360;

const WORDS = [
  "ALGORITHM", "CIPHER", "PYTHON", "BINARY", "MATRIX", "QUANTUM", "NEURAL",
  "SYNTAX", "VECTOR", "KERNEL", "LAMBDA", "BUFFER", "SOCKET", "THREAD",
  "CRYPTO", "PIXEL", "SHADER", "RENDER", "CURSOR", "DAEMON", "STACK",
  "SCRIPT", "MODULE", "SIGNAL", "DECODE", "ENCODE", "INJECT", "BREACH",
  "NEXUS", "PORTAL", "GLITCH", "VIRUS", "PROXY", "CACHE", "QUERY",
];

function caesarShift(word: string, shift: number): string {
  return word.split("").map(c => {
    const code = c.charCodeAt(0) - 65;
    return String.fromCharCode(((code + shift) % 26) + 65);
  }).join("");
}

function substitutionCipher(word: string): { encoded: string; key: Record<string, string> } {
  const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const shuffled = [...alpha].sort(() => Math.random() - 0.5);
  const key: Record<string, string> = {};
  alpha.forEach((c, i) => key[c] = shuffled[i]);
  return { encoded: word.split("").map(c => key[c]).join(""), key };
}

interface MatrixDrop { x: number; y: number; char: string; speed: number; alpha: number; }

export default function CodeCrackerGame({ onGameOver }: GameComponentProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [started, setStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const stateRef = useRef<any>(null);
  const inputRef = useRef("");

  const reset = () => { stateRef.current = null; inputRef.current = ""; setScore(0); setGameOver(false); setStarted(false); };

  const init = useCallback(() => {
    const drops: MatrixDrop[] = [];
    for (let i = 0; i < 50; i++) {
      drops.push({ x: Math.random() * W, y: Math.random() * H, char: String.fromCharCode(33 + Math.floor(Math.random() * 94)), speed: 1 + Math.random() * 3, alpha: 0.1 + Math.random() * 0.4 });
    }
    const word = WORDS[Math.floor(Math.random() * WORDS.length)];
    return {
      word, level: 1, score: 0, streak: 0, lives: 3,
      cipher: "caesar", shift: 3 + Math.floor(Math.random() * 20),
      encoded: caesarShift(word, 3),
      hint: "", hintsUsed: 0, timer: 600, maxTimer: 600,
      drops, particles: [] as any[], solved: false, solveFlash: 0,
      gameOver: false,
    };
  }, []);

  const nextWord = useCallback((s: any) => {
    s.level++;
    const word = WORDS[Math.floor(Math.random() * WORDS.length)];
    s.word = word;
    if (s.level < 4) {
      s.cipher = "caesar"; s.shift = 3 + Math.floor(Math.random() * 20);
      s.encoded = caesarShift(word, s.shift);
    } else {
      s.cipher = "substitution";
      const { encoded } = substitutionCipher(word);
      s.encoded = encoded;
    }
    s.hint = ""; s.hintsUsed = 0;
    s.timer = Math.max(300, 600 - s.level * 30); s.maxTimer = s.timer;
    s.solved = false;
    inputRef.current = "";
  }, []);

  useEffect(() => {
    if (!started || gameOver) return;
    if (!stateRef.current) stateRef.current = init();
    const c = canvasRef.current!; const ctx = c.getContext("2d")!;
    const s = stateRef.current;

    const kd = (e: KeyboardEvent) => {
      e.preventDefault();
      if (s.gameOver || s.solved) return;
      if (e.key === "Backspace") { inputRef.current = inputRef.current.slice(0, -1); return; }
      if (e.key === "Enter") {
        if (inputRef.current.toUpperCase() === s.word) {
          s.solved = true; s.solveFlash = 40;
          s.streak++; const bonus = Math.floor(s.timer * 0.5) + s.streak * 20;
          s.score += bonus; setScore(s.score); playScore();
          for (let i = 0; i < 20; i++) s.particles.push({ x: W / 2 + (Math.random() - 0.5) * 200, y: H / 2, vx: (Math.random() - 0.5) * 8, vy: -Math.random() * 6, life: 30, color: "#4caf50" });
          setTimeout(() => nextWord(s), 1200);
        } else {
          s.lives--; s.streak = 0; playHit();
          for (let i = 0; i < 10; i++) s.particles.push({ x: W / 2 + (Math.random() - 0.5) * 100, y: H / 2, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, life: 20, color: "#f44336" });
          if (s.lives <= 0) { s.gameOver = true; setScore(s.score); setGameOver(true); playGameOver(); onGameOver(s.score); }
          inputRef.current = "";
        }
        return;
      }
      if (e.key === "?" || e.key === "h") {
        // hint: reveal a letter
        if (s.hintsUsed < s.word.length - 1) {
          s.hint += s.word[s.hintsUsed]; s.hintsUsed++; s.score = Math.max(0, s.score - 10);
        }
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key) && inputRef.current.length < s.word.length) {
        inputRef.current += e.key.toUpperCase();
      }
    };
    window.addEventListener("keydown", kd);

    let raf: number, tick = 0;

    const loop = () => {
      tick++;
      if (!s.gameOver && !s.solved) {
        s.timer--;
        if (s.timer <= 0) { s.lives--; s.streak = 0; playHit();
          if (s.lives <= 0) { s.gameOver = true; setScore(s.score); setGameOver(true); playGameOver(); onGameOver(s.score); }
          else nextWord(s);
        }
      }
      if (s.solveFlash > 0) s.solveFlash--;
      s.particles = s.particles.filter((p: any) => { p.x += p.vx; p.y += p.vy; p.vy += 0.1; p.life--; return p.life > 0; });

      // matrix drops
      s.drops.forEach((d: MatrixDrop) => {
        d.y += d.speed;
        if (d.y > H) { d.y = -10; d.x = Math.random() * W; d.char = String.fromCharCode(33 + Math.floor(Math.random() * 94)); }
      });

      // ─── RENDER ───
      ctx.fillStyle = "rgba(0,8,0,0.15)"; ctx.fillRect(0, 0, W, H);
      if (tick % 3 === 0) { ctx.fillStyle = "#000a00"; ctx.fillRect(0, 0, W, H); }

      // matrix rain
      ctx.font = "12px monospace";
      s.drops.forEach((d: MatrixDrop) => {
        ctx.globalAlpha = d.alpha;
        ctx.fillStyle = "#00e676"; ctx.fillText(d.char, d.x, d.y);
      });
      ctx.globalAlpha = 1;

      // cipher wheel (decorative)
      ctx.save(); ctx.translate(W - 60, 80);
      ctx.rotate(tick * 0.005);
      ctx.strokeStyle = "rgba(0,230,118,0.3)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 35, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        ctx.fillStyle = "rgba(0,230,118,0.5)"; ctx.font = "8px monospace";
        ctx.fillText(String.fromCharCode(65 + i), Math.cos(a) * 32 - 3, Math.sin(a) * 32 + 3);
      }
      ctx.restore();

      // encoded word
      ctx.fillStyle = s.solveFlash > 0 ? "#4caf50" : "#00e676";
      ctx.font = "bold 28px monospace";
      const encText = s.encoded;
      ctx.fillText(encText, W / 2 - ctx.measureText(encText).width / 2, H / 2 - 40);

      // cipher type label
      ctx.fillStyle = "#666"; ctx.font = "11px monospace";
      const label = s.cipher === "caesar" ? `Caesar Cipher (shift ${s.shift})` : "Substitution Cipher";
      ctx.fillText(label, W / 2 - ctx.measureText(label).width / 2, H / 2 - 55);

      // hint display
      if (s.hint) {
        ctx.fillStyle = "#ff9800"; ctx.font = "14px monospace";
        ctx.fillText(`Hint: ${s.hint}${"_".repeat(s.word.length - s.hint.length)}`, W / 2 - 60, H / 2 - 10);
      }

      // input
      ctx.fillStyle = "#fff"; ctx.font = "bold 24px monospace";
      const input = inputRef.current + (tick % 40 < 20 ? "▌" : "");
      ctx.fillText(input, W / 2 - ctx.measureText(inputRef.current).width / 2, H / 2 + 30);

      // input boxes
      for (let i = 0; i < s.word.length; i++) {
        const bx = W / 2 - (s.word.length * 22) / 2 + i * 22;
        ctx.strokeStyle = i < inputRef.current.length ? "#00e676" : "#333";
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, H / 2 + 38, 18, 2);
      }

      // timer bar
      ctx.fillStyle = "#222"; ctx.fillRect(40, H - 30, W - 80, 8);
      const tPct = s.timer / s.maxTimer;
      ctx.fillStyle = tPct > 0.3 ? "#00e676" : tPct > 0.1 ? "#ff9800" : "#f44336";
      ctx.fillRect(40, H - 30, (W - 80) * tPct, 8);

      // particles
      s.particles.forEach((p: any) => {
        ctx.globalAlpha = p.life / 30; ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, 4, 4);
      });
      ctx.globalAlpha = 1;

      // HUD
      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(0, 0, W, 26);
      ctx.font = "bold 12px monospace";
      ctx.fillStyle = "#ef5350"; ctx.fillText(`♥ ${s.lives}`, 8, 17);
      ctx.fillStyle = "#ffd600"; ctx.fillText(`Streak: ${s.streak}`, 60, 17);
      ctx.fillStyle = "#aaa"; ctx.fillText(`LV ${s.level}`, W / 2 - 15, 17);
      ctx.fillStyle = "#fff"; ctx.fillText(`${s.score}pts`, W - 80, 17);
      ctx.fillStyle = "#666"; ctx.font = "10px monospace"; ctx.fillText("H = hint", W / 2 + 30, 17);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); };
  }, [started, gameOver, onGameOver, init, nextWord]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas ref={canvasRef} width={W} height={H} className="rounded-lg border border-border w-full max-w-[560px] aspect-[4/3] bg-black" />
      {!started && !gameOver && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center space-y-2">
          <p className="text-muted-foreground text-sm">Type the decoded word & press ENTER. Press H for hints! 🔐</p>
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
