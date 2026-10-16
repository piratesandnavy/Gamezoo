import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Crown, Undo2 } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { playMove, playSelect, playCapture, playInvalid, playVictory, playGameOver, playPromotion } from "@/lib/game-sounds";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useScreenShake } from "@/hooks/use-screen-shake";
import DifficultyPicker from "@/components/games/DifficultyPicker";
import GameOverScreen from "@/components/games/GameOverScreen";
import type { DifficultyLevel } from "@/hooks/use-difficulty";
import { toast } from "sonner";
import ProHistoryButton from "@/components/games/ProHistoryButton";
import { supabase } from "@/integrations/supabase/client";
import { getActiveChallengeId } from "@/hooks/use-challenge";
import { rememberDifficulty } from "@/lib/duel-difficulty";
import {
  type Board, type Move, initBoard, legalMoves, applyMove, count, pickAiMove, isWhite, isMandatoryJump,
} from "@/lib/checkers-logic";

const DIFF_BONUS: Record<DifficultyLevel, number> = { chill: 1, normal: 1.5, hard: 2.25, insane: 3 };

function Puck({ white, king }: { white: boolean; king: boolean }) {
  return (
    <motion.div
      layout
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={`relative flex h-[78%] w-[78%] items-center justify-center rounded-full border-2 ${
        white
          ? "border-neon-cyan bg-neon-cyan/25 shadow-[0_0_12px_hsl(var(--neon-cyan)/0.7)]"
          : "border-neon-magenta bg-neon-magenta/25 shadow-[0_0_12px_hsl(var(--neon-magenta)/0.7)]"
      }`}
    >
      <div className={`absolute inset-[18%] rounded-full border ${white ? "border-neon-cyan/60" : "border-neon-magenta/60"}`} />
      {king && <Crown className={`relative h-1/2 w-1/2 ${white ? "text-neon-cyan" : "text-neon-magenta"} drop-shadow-[0_0_6px_currentColor]`} />}
    </motion.div>
  );
}

export default function CheckersGame({ onGameOver, hatchDifficulty, hatchNoUndo }: GameComponentProps) {
  const { shakeClass, triggerShake } = useScreenShake();

  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const aiTimer = useRef<number | null>(null);
  const gameAreaRef = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  const [boardSize, setBoardSize] = useState(0);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(hatchDifficulty ?? "normal");
  const [board, setBoard] = useState<Board>(initBoard);
  const [history, setHistory] = useState<Board[]>([]);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [whiteTurn, setWhiteTurn] = useState(true);
  const [result, setResult] = useState<null | "win" | "lose">(null);
  const [captures, setCaptures] = useState(0);
  const [bestChain, setBestChain] = useState(0);
  const [lastMove, setLastMove] = useState<Move | null>(null);
  const [popup, setPopup] = useState<{ id: number; text: string } | null>(null);
  const [cursor, setCursor] = useState<[number, number]>([5, 0]);
  const [lockedDifficulty, setLockedDifficulty] = useState<DifficultyLevel | null>(hatchDifficulty ?? null);

  // Duels lock to the challenger's difficulty so scores compare apples-to-apples.
  useEffect(() => {
    const id = getActiveChallengeId();
    if (!id) return;
    supabase.from("challenges").select("difficulty").eq("id", id).maybeSingle().then(({ data }) => {
      const d = (data as { difficulty?: string | null } | null)?.difficulty as DifficultyLevel | null;
      if (d) { setLockedDifficulty(d); setDifficulty(d); }
    });
  }, []);

  useEffect(() => { if (!lockedDifficulty) rememberDifficulty("checkers", difficulty); }, [difficulty, lockedDifficulty]);

  const forced = isMandatoryJump(difficulty);
  const playerMoves = whiteTurn && !result ? legalMoves(board, true, forced) : [];
  const mustJump = forced && playerMoves.some((m) => m.captures.length > 0);
  const movesFromSel = selected ? playerMoves.filter((m) => m.path[0][0] === selected[0] && m.path[0][1] === selected[1]) : [];
  const { white: whiteCount, black: blackCount } = count(board);

  const flash = (text: string) => setPopup({ id: Date.now(), text });

  // Detect player having no moves
  useEffect(() => {
    if (started && whiteTurn && !result && legalMoves(board, true, forced).length === 0) setResult("lose");
  }, [board, whiteTurn, result, started, forced]);

  const runAi = useCallback((b: Board) => {
    aiTimer.current = window.setTimeout(() => {
      const m = pickAiMove(b, difficulty);
      if (!m) { setResult("win"); return; }
      const nb = applyMove(b, m);
      if (m.captures.length) { playCapture(); if (m.captures.length > 1) triggerShake("medium"); }
      else playMove();
      if (m.promotes) playPromotion();
      setBoard(nb); setLastMove(m);
      if (count(nb).white === 0) setResult("lose");
      setWhiteTurn(true);
    }, 450);
  }, [difficulty, triggerShake]);

  useEffect(() => () => { if (aiTimer.current) clearTimeout(aiTimer.current); }, []);

  useEffect(() => {
    if (!started) return;
    const area = gameAreaRef.current;
    if (!area) return;
    const fitBoard = () => setBoardSize(Math.floor(Math.min(area.clientWidth, area.clientHeight)));
    fitBoard();
    const observer = new ResizeObserver(fitBoard);
    observer.observe(area);
    return () => observer.disconnect();
  }, [started]);

  const handleClick = (r: number, c: number) => {
    if (result || !whiteTurn) return;
    if (selected) {
      const m = movesFromSel.find((mv) => { const e = mv.path[mv.path.length - 1]; return e[0] === r && e[1] === c; });
      if (m) {
        const nb = applyMove(board, m);
        setHistory((h) => [...h, board]);
        const n = m.captures.length;
        if (n) {
          playCapture();
          setCaptures((x) => x + n);
          setBestChain((x) => Math.max(x, n));
          if (n >= 2) { flash(n === 2 ? "DOUBLE JUMP!" : n === 3 ? "TRIPLE JUMP!" : `${n}x CHAIN!`); triggerShake(n >= 3 ? "heavy" : "medium"); }
        } else playMove();
        if (m.promotes) { playPromotion(); flash("CROWNED!"); }
        setBoard(nb); setSelected(null); setLastMove(m);
        if (count(nb).black === 0) { setResult("win"); return; }
        setWhiteTurn(false);
        runAi(nb);
        return;
      }
    }
    if (isWhite(board[r][c])) {
      const has = playerMoves.some((mv) => mv.path[0][0] === r && mv.path[0][1] === c);
      if (has) { setSelected([r, c]); playSelect(); }
      else { setSelected(null); playInvalid(); if (mustJump) toast("A jump is available — captures are required!"); }
      return;
    }
    setSelected(null);
    playInvalid();
  };

  const undo = () => {
    if (hatchNoUndo || !whiteTurn || result || history.length === 0) return;
    setBoard(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setSelected(null); setLastMove(null);
  };

  useEffect(() => {
    if (result && !savedRef.current) {
      savedRef.current = true;
      if (result === "win") playVictory(); else playGameOver();
      const base = (result === "win" ? 500 : 0) + whiteCount * 20 + captures * 15 + bestChain * 25;
      onGameOver(Math.round(base * DIFF_BONUS[difficulty]), Math.round((Date.now() - startRef.current) / 1000), result === "win");
    }
  }, [result, whiteCount, captures, bestChain, difficulty, onGameOver]);

  const restart = useCallback(() => {
    if (aiTimer.current) clearTimeout(aiTimer.current);
    savedRef.current = false; startRef.current = Date.now();
    setBoard(initBoard()); setHistory([]); setSelected(null); setWhiteTurn(true); setResult(null);
    setCaptures(0); setBestChain(0); setLastMove(null); setStarted(true); setCursor([5, 0]);
  }, []);

  useSpaceStart(restart, !started || !!result);

  useTeslaInput({
    onUp: () => setCursor(([r, c]) => [Math.max(0, r - 1), c]),
    onDown: () => setCursor(([r, c]) => [Math.min(7, r + 1), c]),
    onLeft: () => setCursor(([r, c]) => [r, Math.max(0, c - 1)]),
    onRight: () => setCursor(([r, c]) => [r, Math.min(7, c + 1)]),
    onConfirm: () => handleClick(cursor[0], cursor[1]),
  }, started && !result && whiteTurn);

  if (!started) return (
    <div className="text-center space-y-5 py-8">
      <div className="mx-auto flex h-40 w-40 items-center justify-center animate-float"><Puck white king /></div>
      <p className="font-display text-4xl text-foreground">NEON CHECKERS</p>
      <p className="mx-auto max-w-sm text-sm text-muted-foreground">{forced ? "Official rules: captures are required. Harder opponents pay more." : "Casual rules: jumps are optional. Harder opponents pay more."}</p>
      {lockedDifficulty ? (
        <p className="mx-auto inline-block rounded-full border border-neon-magenta/60 bg-neon-magenta/15 px-4 py-1.5 font-display text-xs tracking-widest text-neon-magenta shadow-[0_0_12px_hsl(var(--neon-magenta)/0.4)]">
          🔒 {hatchDifficulty ? "HATCH TRIAL" : "DUEL"} · {lockedDifficulty.toUpperCase()}
        </p>
      ) : (
        <DifficultyPicker value={difficulty} onChange={setDifficulty} />
      )}
      <p className="text-[10px] font-display tracking-widest text-muted-foreground">{{ chill: "CHILL · RANDOM AI · OPTIONAL JUMPS", normal: "NORMAL · GREEDY AI · OPTIONAL JUMPS", hard: "HARD · OFFICIAL RULES", insane: "INSANE · OFFICIAL RULES · DEEP AI" }[difficulty]}</p>
      <button onClick={restart} className="rounded-lg bg-secondary px-6 py-2 font-display text-sm text-secondary-foreground tracking-wider hover:bg-secondary/90">PLAY</button>
    </div>
  );

  const destSet = new Set(movesFromSel.map((m) => m.path[m.path.length - 1].join(",")));
  const pathSet = new Set(movesFromSel.flatMap((m) => m.path.slice(1, -1).map((s) => s.join(","))));
  const jumpers = new Set(mustJump ? playerMoves.map((m) => m.path[0].join(",")) : []);
  const lastSet = new Set(lastMove ? [lastMove.path[0].join(","), lastMove.path[lastMove.path.length - 1].join(",")] : []);

  return (
    <div className={`relative flex flex-col h-full w-full gap-2 touch-none ${shakeClass}`}>
      <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/50 neon-border px-3 py-2 text-sm flex-shrink-0">
        <span className="font-display flex items-center gap-2">
          <span className="text-neon-cyan">{whiteCount}</span><span className="text-muted-foreground">vs</span><span className="text-neon-magenta">{blackCount}</span>
          <span className="rounded-full border border-border/60 px-2 py-0.5 text-[9px] tracking-widest text-muted-foreground">
            {lockedDifficulty ? "🔒 " : ""}{difficulty.toUpperCase()}
          </span>
        </span>
        <span className={`text-xs ${mustJump ? "text-neon-yellow" : "text-muted-foreground"}`}>
          {result ? "" : !whiteTurn ? "AI thinking…" : mustJump ? "Jump required!" : "Your turn"}
        </span>
        <ProHistoryButton
          action="Undo"
          available={!hatchNoUndo && whiteTurn && !result && history.length > 0}
          icon={Undo2}
          onActivate={undo}
          className="gap-1 rounded-md border border-border/50 px-2 py-1 font-display text-[10px] tracking-wider text-foreground disabled:opacity-40"
          iconClassName="h-3 w-3"
        />
      </div>

      <div ref={gameAreaRef} className="relative flex-1 min-h-0 min-w-0 flex items-center justify-center overflow-hidden">
        <div
          className="grid shrink-0 gap-0 overflow-hidden rounded-lg border-2 border-neon-cyan/30 shadow-[0_0_24px_hsl(var(--neon-cyan)/0.15)]"
          style={{
            gridTemplateColumns: "repeat(8,minmax(0,1fr))",
            gridTemplateRows: "repeat(8,minmax(0,1fr))",
            width: boardSize || undefined,
            height: boardSize || undefined,
          }}
        >
          {board.map((row, r) => row.map((cell, c) => {
            const k = `${r},${c}`;
            const dark = (r + c) % 2 === 1;
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const isCur = cursor[0] === r && cursor[1] === c;
            return (
              <div key={k} onClick={() => handleClick(r, c)}
                className={`relative min-h-0 min-w-0 flex items-center justify-center cursor-pointer ${dark ? "bg-muted/50" : "bg-background"} ${lastSet.has(k) ? "bg-neon-purple/20" : ""} ${isSel ? "ring-2 ring-inset ring-neon-yellow" : isCur ? "ring-2 ring-inset ring-primary/60" : ""} ${jumpers.has(k) && !isSel ? "animate-pulse ring-2 ring-inset ring-neon-yellow/60" : ""}`}>
                {destSet.has(k) && <div className="absolute h-1/3 w-1/3 rounded-full bg-neon-green/60 shadow-[0_0_10px_hsl(var(--neon-green))]" />}
                {pathSet.has(k) && <div className="absolute h-1/5 w-1/5 rounded-full bg-neon-green/30" />}
                {cell && <Puck white={isWhite(cell)} king={cell === "W" || cell === "B"} />}
              </div>
            );
          }))}
        </div>
        <AnimatePresence>
          {popup && (
            <motion.p key={popup.id} initial={{ opacity: 0, y: 10, scale: 0.8 }} animate={{ opacity: 1, y: -10, scale: 1.1 }} exit={{ opacity: 0 }}
              onAnimationComplete={() => setTimeout(() => setPopup((p) => (p?.id === popup.id ? null : p)), 500)}
              className="pointer-events-none absolute font-display text-2xl font-black text-neon-yellow drop-shadow-[0_0_10px_hsl(var(--neon-yellow))]">
              {popup.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {result && (
        <div className="absolute inset-0 z-20 overflow-y-auto bg-background/95 p-3">
          <GameOverScreen
            gameId="checkers"
            score={Math.round(((result === "win" ? 500 : 0) + whiteCount * 20 + captures * 15 + bestChain * 25) * DIFF_BONUS[difficulty])}
            isWin={result === "win"}
            statLine={`${captures} captures • Best chain ${bestChain} • ${difficulty}`}
            onRestart={restart}
            skipSave
          />
        </div>
      )}
    </div>
  );
}
