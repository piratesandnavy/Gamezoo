import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { GAMES } from "@/lib/games-data";
import ResultCard from "./ResultCard";

/* ── Per-game personality ── */
const GAME_VOICES: Record<string, { lose: string[]; win: string[]; icon: string }> = {
  snake: {
    lose: ["You ate yourself. Again.", "The tail always wins.", "Ouroboros'd.", "Your own worst enemy — literally."],
    win: ["Maximum snek achieved.", "The garden fears you.", "Ssssuperb."],
    icon: "🐍",
  },
  tetris: {
    lose: ["Buried alive.", "The blocks won.", "Stacked against you.", "Gravity always wins."],
    win: ["Line clear legend.", "Tetromino master.", "Not a single gap."],
    icon: "🟦",
  },
  asteroids: {
    lose: ["Space dust.", "Asteroid food.", "Lost in the void.", "The cosmos is unforgiving."],
    win: ["Clear skies, commander.", "Space is yours.", "Not a scratch."],
    icon: "☄️",
  },
  pacman: {
    lose: ["The ghosts ate well tonight.", "Chomped by the chomper.", "Blinky sends his regards.", "You had ONE job — eat dots."],
    win: ["MAZE CLEARED!", "Every dot devoured.", "The ghosts are crying."],
    icon: "😋",
  },
};

const DEFAULT_VOICE = {
  lose: ["Better luck next time.", "That's rough.", "The game wins this round."],
  win: ["Nice work!", "Victory!", "Crushed it."],
  icon: "🎮",
};

/* ── Escalating death streak reactions ── */
const STREAK_REACTIONS = [
  "", // 0 — unused
  "", // 1 — first death, just the personality line
  "Back for more?",
  "Okay, getting warmer.",
  "Persistence is a skill too.",
  "Are you okay?",
  "This is getting personal.",
  "Maybe take a breath.",
  "The game respects your dedication.",
  "Legend says they're still trying…",
  "💀💀💀 UNHINGED MODE 💀💀💀",
];

/* ── Score context helper ── */
function getScoreContext(score: number, personalBest: number | null) {
  if (personalBest === null) return null;
  const diff = personalBest - score;
  if (score > personalBest) return { text: "🔥 NEW PERSONAL BEST!", cls: "text-neon-yellow" };
  if (diff === 0) return { text: "Tied your personal best!", cls: "text-neon-green" };
  if (diff <= 5) return { text: `${diff} point${diff > 1 ? "s" : ""} from your best. Devastating.`, cls: "text-destructive" };
  if (diff <= 20) return { text: `So close — PB is ${personalBest}`, cls: "text-muted-foreground" };
  return { text: `Personal best: ${personalBest}`, cls: "text-muted-foreground/70" };
}

/* ── Death streak storage ── */
function getDeathStreak(gameId: string): number {
  try { return parseInt(sessionStorage.getItem(`streak_${gameId}`) || "0", 10); } catch { return 0; }
}
function bumpDeathStreak(gameId: string): number {
  const n = getDeathStreak(gameId) + 1;
  try { sessionStorage.setItem(`streak_${gameId}`, String(n)); } catch {}
  return n;
}
function resetDeathStreak(gameId: string) {
  try { sessionStorage.removeItem(`streak_${gameId}`); } catch {}
}

/* ── Sound effects ── */
function playLoseSound() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    // Descending sad tones
    [400, 300, 200].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.15 + 0.15);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.15);
      osc.stop(ctx.currentTime + i * 0.15 + 0.15);
    });
    setTimeout(() => ctx.close(), 600);
  } catch {}
}

function playWinSound() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    [523, 659, 784, 1047].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + i * 0.1 + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.1);
      osc.stop(ctx.currentTime + i * 0.1 + 0.2);
    });
    setTimeout(() => ctx.close(), 800);
  } catch {}
}

/* ── Component ── */
interface GameOverScreenProps {
  gameId: string;
  score: number;
  isWin?: boolean;
  /** Extra stat line, e.g. "Length: 12" or "Lines: 8" */
  statLine?: string;
  onRestart: () => void;
}

export default function GameOverScreen({ gameId, score, isWin = false, statLine, onRestart }: GameOverScreenProps) {
  const { user } = useAuth();
  const gameData = GAMES.find((g) => g.id === gameId);
  const [phase, setPhase] = useState<"freeze" | "reveal">("freeze");
  const [personalBest, setPersonalBest] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const hasPlayedSound = useRef(false);

  // Freeze frame pause
  useEffect(() => {
    const timer = setTimeout(() => setPhase("reveal"), 500);
    return () => clearTimeout(timer);
  }, []);

  // SPACE key shortcut for restart
  useEffect(() => {
    if (phase !== "reveal") return;
    const handler = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        if (isWin) resetDeathStreak(gameId);
        onRestart();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [phase, isWin, gameId, onRestart]);

  // Sound on reveal
  useEffect(() => {
    if (phase === "reveal" && !hasPlayedSound.current) {
      hasPlayedSound.current = true;
      if (isWin) { playWinSound(); resetDeathStreak(gameId); }
      else { playLoseSound(); setStreak(bumpDeathStreak(gameId)); }
    }
  }, [phase, isWin, gameId]);

  // Fetch personal best
  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("game_sessions")
      .select("score")
      .eq("game_id", gameId)
      .eq("user_id", user.id)
      .order("score", { ascending: false })
      .limit(1)
      .then(({ data }) => {
        if (data && data.length > 0) setPersonalBest(data[0].score);
      });
  }, [user?.id, gameId]);

  const voice = GAME_VOICES[gameId] || DEFAULT_VOICE;
  const lines = isWin ? voice.win : voice.lose;
  const personalityLine = lines[Math.floor(Math.random() * lines.length)];
  const scoreCtx = getScoreContext(score, personalBest);
  const streakLine = !isWin && streak >= 2 ? STREAK_REACTIONS[Math.min(streak, STREAK_REACTIONS.length - 1)] : null;

  return (
    <div className="relative">
      {/* Freeze frame overlay */}
      <AnimatePresence>
        {phase === "freeze" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-10 flex items-center justify-center"
          >
            <motion.span
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1.3, opacity: 1 }}
              className={`font-display text-5xl ${isWin ? "text-neon-green" : "text-destructive"}`}
            >
              {isWin ? voice.icon : "💥"}
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main content */}
      <AnimatePresence>
        {phase === "reveal" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="text-center space-y-2 py-2"
          >
            {/* Title */}
            <motion.p
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 15 }}
              className={`font-display text-xl ${isWin ? "text-neon-green" : "text-destructive"}`}
            >
              {isWin ? "YOU WIN" : "GAME OVER"}
            </motion.p>

            {/* Personality line */}
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-sm text-muted-foreground italic"
            >
              "{personalityLine}"
            </motion.p>

            {/* Score */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.35 }}
              className="space-y-0.5"
            >
              <p className="text-muted-foreground">
                Score: <span className="text-neon-yellow font-display text-lg">{score}</span>
                {statLine && <span className="ml-2 text-xs">· {statLine}</span>}
              </p>
              {scoreCtx && (
                <p className={`text-xs font-display tracking-wide ${scoreCtx.cls}`}>
                  {scoreCtx.text}
                </p>
              )}
            </motion.div>

            {/* Death streak */}
            {streakLine && (
              <motion.p
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 }}
                className={`text-xs ${streak >= 10 ? "text-destructive font-display animate-pulse" : "text-muted-foreground/60"}`}
              >
                {streakLine}
                {streak >= 3 && <span className="ml-1 text-muted-foreground/40">({streak} in a row)</span>}
              </motion.p>
            )}

            {/* Shareable Result Card */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              <ResultCard
                gameTitle={gameData?.title || gameId}
                gameId={gameId}
                emoji={voice.icon}
                score={score}
                personalBest={personalBest}
                isWin={isWin}
                statLine={statLine}
              />
            </motion.div>

            {/* Restart */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="space-y-1"
            >
              <button
                onClick={() => { if (isWin) resetDeathStreak(gameId); onRestart(); }}
                className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90 mt-2"
              >
                {isWin ? "PLAY AGAIN" : "TRY AGAIN"}
              </button>
              <p className="text-[10px] text-muted-foreground/50">or press SPACE</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
