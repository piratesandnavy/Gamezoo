import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import { playMove, playDiceRoll, playCapture, playVictory, playGameOver, playScore } from "@/lib/game-sounds";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useDifficulty, type DifficultyLevel } from "@/hooks/use-difficulty";
import DifficultyPicker from "./DifficultyPicker";
import ControlHint from "./ControlHint";

/* ═══════════════════════════════════════════════════
   GLOW GAMMON — Full Backgammon with Neon Tavern aesthetic
   ═══════════════════════════════════════════════════ */

// ── Constants ──
const TOTAL_PIECES = 15;
const PLAYER = 1;  // positive
const AI = -1;     // negative
const BAR_PLAYER = 24; // virtual index for player bar
const BAR_AI = 25;     // virtual index for AI bar
const OFF = 26;        // virtual index for bearing off

// ── Initial board setup (standard backgammon) ──
// points[0..23], positive = player pieces, negative = AI pieces
function initialBoard(): number[] {
  const b = new Array(24).fill(0);
  // Player pieces (moving 0→23)
  b[0] = 2; b[11] = 5; b[16] = 3; b[18] = 5;
  // AI pieces (moving 23→0)
  b[23] = -2; b[12] = -5; b[7] = -3; b[5] = -5;
  return b;
}

interface GameState {
  points: number[];
  bar: [number, number]; // [player, ai]
  off: [number, number]; // [player, ai]
  dice: number[];        // remaining die values to use
  turn: "player" | "ai";
  selected: number | null; // selected point or BAR_PLAYER
  validMoves: number[];
  rolled: boolean;
  hits: number; // track hits for scoring
}

function newState(): GameState {
  return {
    points: initialBoard(),
    bar: [0, 0],
    off: [0, 0],
    dice: [],
    turn: "player",
    selected: null,
    validMoves: [],
    rolled: false,
    hits: 0,
  };
}

// ── Logic helpers ──
function allInHome(points: number[], bar: number, who: typeof PLAYER | typeof AI): boolean {
  if (bar > 0) return false;
  if (who === PLAYER) {
    for (let i = 0; i < 18; i++) if (points[i] > 0) return false;
    return true;
  } else {
    for (let i = 6; i < 24; i++) if (points[i] < 0) return false;
    return true;
  }
}

function getValidMovesForPiece(
  points: number[], bar: [number, number], off: [number, number],
  from: number, dice: number[], who: typeof PLAYER | typeof AI
): number[] {
  const moves: number[] = [];
  const uniqueDice = [...new Set(dice)];

  for (const d of uniqueDice) {
    let to: number;
    if (from === BAR_PLAYER) {
      to = d - 1; // enter from 0-side
    } else if (from === BAR_AI) {
      to = 24 - d; // enter from 23-side
    } else {
      to = who === PLAYER ? from + d : from - d;
    }

    // Bearing off
    if (who === PLAYER && allInHome(points, bar[0], PLAYER)) {
      if (from !== BAR_PLAYER && from >= 18) {
        if (to >= 24) {
          // Exact or higher die when it's the farthest piece
          if (to === 24) { moves.push(OFF); continue; }
          // Higher die: only if no pieces on lower points in home
          let farthest = true;
          for (let i = 18; i < from; i++) if (points[i] > 0) { farthest = false; break; }
          if (farthest) { moves.push(OFF); continue; }
        }
      }
    }
    if (who === AI && allInHome(points, bar[1], AI)) {
      if (from !== BAR_AI && from < 6) {
        if (to < 0) {
          if (to === -1) { moves.push(OFF); continue; }
          let farthest = true;
          for (let i = 5; i > from; i--) if (points[i] < 0) { farthest = false; break; }
          if (farthest) { moves.push(OFF); continue; }
        }
      }
    }

    if (to < 0 || to > 23) continue;

    // Can't land on 2+ opponent pieces
    if (who === PLAYER && points[to] < -1) continue;
    if (who === AI && points[to] > 1) continue;

    moves.push(to);
  }
  return [...new Set(moves)];
}

function applyMove(
  state: GameState, from: number, to: number, who: typeof PLAYER | typeof AI
): GameState {
  const s: GameState = {
    ...state,
    points: [...state.points],
    bar: [...state.bar] as [number, number],
    off: [...state.off] as [number, number],
    dice: [...state.dice],
    selected: null,
    validMoves: [],
  };

  // Determine die used
  let dieUsed = 0;
  if (to === OFF) {
    if (who === PLAYER) {
      // Find smallest die that works
      const dist = 24 - from;
      const sorted = [...s.dice].sort((a, b) => a - b);
      dieUsed = sorted.find(d => d >= dist) || sorted[sorted.length - 1];
    } else {
      const dist = from + 1;
      const sorted = [...s.dice].sort((a, b) => a - b);
      dieUsed = sorted.find(d => d >= dist) || sorted[sorted.length - 1];
    }
  } else if (from === BAR_PLAYER) {
    dieUsed = to + 1;
  } else if (from === BAR_AI) {
    dieUsed = 24 - to;
  } else {
    dieUsed = Math.abs(to - from);
  }

  // Remove die
  const dIdx = s.dice.indexOf(dieUsed);
  if (dIdx !== -1) s.dice.splice(dIdx, 1);

  // Remove piece from source
  if (from === BAR_PLAYER) {
    s.bar[0]--;
  } else if (from === BAR_AI) {
    s.bar[1]--;
  } else {
    s.points[from] += who === PLAYER ? -1 : 1;
  }

  // Place piece at destination
  if (to === OFF) {
    if (who === PLAYER) s.off[0]++;
    else s.off[1]++;
    playScore();
  } else {
    // Check for hit
    if (who === PLAYER && s.points[to] === -1) {
      s.points[to] = 0;
      s.bar[1]++;
      s.hits++;
      playCapture();
    } else if (who === AI && s.points[to] === 1) {
      s.points[to] = 0;
      s.bar[0]++;
      s.hits++;
      playCapture();
    } else {
      playMove();
    }
    s.points[to] += who === PLAYER ? 1 : -1;
  }

  return s;
}

function hasAnyMove(
  points: number[], bar: [number, number], off: [number, number],
  dice: number[], who: typeof PLAYER | typeof AI
): boolean {
  if (dice.length === 0) return false;
  if (who === PLAYER && bar[0] > 0) {
    return getValidMovesForPiece(points, bar, off, BAR_PLAYER, dice, PLAYER).length > 0;
  }
  if (who === AI && bar[1] > 0) {
    return getValidMovesForPiece(points, bar, off, BAR_AI, dice, AI).length > 0;
  }
  for (let i = 0; i < 24; i++) {
    if (who === PLAYER && points[i] > 0) {
      if (getValidMovesForPiece(points, bar, off, i, dice, PLAYER).length > 0) return true;
    }
    if (who === AI && points[i] < 0) {
      if (getValidMovesForPiece(points, bar, off, i, dice, AI).length > 0) return true;
    }
  }
  return false;
}

// ── AI ──
function aiPickMove(
  state: GameState, difficulty: DifficultyLevel
): { from: number; to: number } | null {
  const candidates: { from: number; to: number; score: number }[] = [];

  const sources: number[] = [];
  if (state.bar[1] > 0) {
    sources.push(BAR_AI);
  } else {
    for (let i = 0; i < 24; i++) if (state.points[i] < 0) sources.push(i);
  }

  for (const from of sources) {
    const moves = getValidMovesForPiece(state.points, state.bar, state.off, from, state.dice, AI);
    for (const to of moves) {
      let score = 0;
      if (difficulty === "chill") {
        score = Math.random() * 10; // random
      } else {
        // Bearing off is great
        if (to === OFF) score += 50;
        // Hitting a blot
        else if (state.points[to] === 1) score += 30;
        // Making a point (pair)
        else if (state.points[to] === -1) score += 20;
        // Moving farthest piece
        if (from !== BAR_AI) score += (23 - from) * 0.5;
        // Avoid leaving blots (hard+)
        if (difficulty === "hard" || difficulty === "insane") {
          if (to !== OFF && Math.abs(state.points[to]) === 0) {
            // Landing alone = blot risk
            score -= 10;
          }
        }
        if (difficulty !== "insane") score += Math.random() * 5;
      }
      candidates.push({ from, to, score });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0];
}

// ── Pip count ──
function pipCount(points: number[], bar: [number, number], who: typeof PLAYER | typeof AI): number {
  let pips = 0;
  if (who === PLAYER) {
    pips += bar[0] * 25;
    for (let i = 0; i < 24; i++) if (points[i] > 0) pips += points[i] * (24 - i);
  } else {
    pips += bar[1] * 25;
    for (let i = 0; i < 24; i++) if (points[i] < 0) pips += Math.abs(points[i]) * (i + 1);
  }
  return pips;
}

// ── Board visual constants ──
const POINT_COLORS = ["bg-neon-yellow/60", "bg-primary/40"];

// ── Component ──
export default function BackgammonGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("normal");
  const [gs, setGs] = useState<GameState>(newState);
  const [gameEnded, setGameEnded] = useState(false);
  const [showPips, setShowPips] = useState(false);
  const aiTimerRef = useRef<number | null>(null);

  const won = gs.off[0] >= TOTAL_PIECES;
  const lost = gs.off[1] >= TOTAL_PIECES;
  const isOver = won || lost;

  // Score calculation
  const finalScore = useMemo(() => {
    if (!isOver) return 0;
    if (won) {
      let s = 500;
      s += gs.off[0] * 50;
      if (gs.off[1] === 0) s += 200; // gammon
      s += gs.hits * 10;
      return s;
    }
    return gs.hits * 10;
  }, [isOver, won, gs.off, gs.hits]);

  // Handle game over
  useEffect(() => {
    if (isOver && !savedRef.current) {
      savedRef.current = true;
      setGameEnded(true);
      if (won) playVictory(); else playGameOver();
      onGameOver(finalScore, Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [isOver, won, finalScore, onGameOver]);

  // Restart
  const restart = useCallback(() => {
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    savedRef.current = false;
    startRef.current = Date.now();
    setGs(newState());
    setGameEnded(false);
    setStarted(true);
  }, []);

  useSpaceStart(restart, !started || gameEnded);

  // Roll dice
  const rollDice = useCallback(() => {
    const d1 = Math.ceil(Math.random() * 6);
    const d2 = Math.ceil(Math.random() * 6);
    const dice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
    playDiceRoll();

    setGs(prev => {
      const next = { ...prev, dice, rolled: true, selected: null, validMoves: [] };
      // Check if player has any moves
      if (!hasAnyMove(next.points, next.bar, next.off, dice, PLAYER)) {
        // No moves, pass to AI
        return { ...next, dice: [], rolled: false, turn: "ai" as const };
      }
      return next;
    });
  }, []);

  // Auto-trigger AI turn
  useEffect(() => {
    if (gs.turn === "ai" && !gs.rolled && !isOver) {
      aiTimerRef.current = window.setTimeout(() => {
        // AI rolls
        const d1 = Math.ceil(Math.random() * 6);
        const d2 = Math.ceil(Math.random() * 6);
        const dice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
        playDiceRoll();
        setGs(prev => ({ ...prev, dice, rolled: true }));
      }, 600);
      return () => { if (aiTimerRef.current) clearTimeout(aiTimerRef.current); };
    }
  }, [gs.turn, gs.rolled, isOver]);

  // AI makes moves sequentially
  useEffect(() => {
    if (gs.turn !== "ai" || !gs.rolled || isOver) return;

    if (gs.dice.length === 0 || !hasAnyMove(gs.points, gs.bar, gs.off, gs.dice, AI)) {
      // AI turn done, pass to player
      aiTimerRef.current = window.setTimeout(() => {
        setGs(prev => ({ ...prev, turn: "player", rolled: false, dice: [] }));
      }, 400);
      return () => { if (aiTimerRef.current) clearTimeout(aiTimerRef.current); };
    }

    aiTimerRef.current = window.setTimeout(() => {
      setGs(prev => {
        const move = aiPickMove(prev, difficulty);
        if (!move) return { ...prev, turn: "player" as const, rolled: false, dice: [] };
        return applyMove(prev, move.from, move.to, AI);
      });
    }, 900);
    return () => { if (aiTimerRef.current) clearTimeout(aiTimerRef.current); };
  }, [gs.turn, gs.rolled, gs.dice, gs.points, gs.bar, gs.off, isOver, difficulty]);

  // Handle point/bar click
  const handleClick = useCallback((idx: number) => {
    if (gs.turn !== "player" || !gs.rolled || isOver) return;

    // Must move from bar first
    if (gs.bar[0] > 0 && idx !== BAR_PLAYER) return;

    setGs(prev => {
      // If clicking on selected piece's valid move target
      if (prev.selected !== null && prev.validMoves.includes(idx)) {
        const next = applyMove(prev, prev.selected, idx, PLAYER);
        // Check if more moves available
        if (next.dice.length > 0 && hasAnyMove(next.points, next.bar, next.off, next.dice, PLAYER)) {
          return next;
        }
        // Turn done
        return { ...next, turn: "ai" as const, rolled: false, dice: [] };
      }

      // If clicking on a player piece, select it
      const isPlayerPiece = idx === BAR_PLAYER
        ? prev.bar[0] > 0
        : (idx >= 0 && idx < 24 && prev.points[idx] > 0);

      if (isPlayerPiece) {
        const vm = getValidMovesForPiece(prev.points, prev.bar, prev.off, idx, prev.dice, PLAYER);
        if (vm.length > 0) {
          return { ...prev, selected: idx, validMoves: vm };
        }
      }

      return { ...prev, selected: null, validMoves: [] };
    });
  }, [gs.turn, gs.rolled, isOver, gs.bar]);

  // Handle bearing off click
  const handleBearOff = useCallback(() => {
    if (gs.turn !== "player" || !gs.rolled || isOver) return;
    if (gs.selected === null || !gs.validMoves.includes(OFF)) return;

    setGs(prev => {
      const next = applyMove(prev, prev.selected!, OFF, PLAYER);
      if (next.dice.length > 0 && hasAnyMove(next.points, next.bar, next.off, next.dice, PLAYER)) {
        return next;
      }
      return { ...next, turn: "ai" as const, rolled: false, dice: [] };
    });
  }, [gs.turn, gs.rolled, isOver, gs.selected, gs.validMoves]);

  // ── Start screen ──
  if (!started) {
    return (
      <div className="text-center space-y-4 py-8">
        <p className="text-[8rem] leading-none animate-float">🎲</p>
        <p className="font-display text-4xl text-foreground tracking-wider">GLOW GAMMON</p>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto">
          Roll dice, move your pieces home, and bear them off before the AI!
        </p>
        <DifficultyPicker value={difficulty} onChange={setDifficulty} />
        <button
          onClick={restart}
          className="rounded-lg bg-neon-yellow px-8 py-3 font-display text-sm text-background tracking-wider hover:opacity-90 transition-opacity"
        >
          PLAY
        </button>
        <p className="text-[10px] text-muted-foreground/60">or press SPACE</p>
      </div>
    );
  }

  // ── Board rendering ──
  // Top row: points 12..7 | bar | 6..1 (AI home board, pieces point down)
  // Bottom row: points 13..18 | bar | 19..24 (Player home board, pieces point up)
  const topLeft = [12, 11, 10, 9, 8, 7].map(i => i - 1);   // indices 11,10,9,8,7,6
  const topRight = [6, 5, 4, 3, 2, 1].map(i => i - 1);      // indices 5,4,3,2,1,0
  const botLeft = [13, 14, 15, 16, 17, 18].map(i => i - 1);  // indices 12,13,14,15,16,17
  const botRight = [19, 20, 21, 22, 23, 24].map(i => i - 1); // indices 18,19,20,21,22,23

  const renderPieces = (pointIdx: number, isTop: boolean) => {
    const count = gs.points[pointIdx];
    const absCount = Math.abs(count);
    if (absCount === 0) return null;
    const isPlayer = count > 0;
    const isSelected = gs.selected === pointIdx;
    const isValidTarget = gs.validMoves.includes(pointIdx);
    const maxShow = Math.min(absCount, 5);
    const spacing = absCount > 5 ? 14 / absCount : 3;

    return (
      <div
        className={`absolute ${isTop ? "top-0" : "bottom-0"} left-1/2 -translate-x-1/2 flex flex-col ${isTop ? "" : "flex-col-reverse"}`}
        style={{ gap: `${spacing}px` }}
      >
        {Array.from({ length: maxShow }, (_, i) => (
          <motion.div
            key={i}
            layout
            className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 cursor-pointer transition-all
              ${isPlayer
                ? `bg-cyan-400 border-cyan-300 ${isSelected ? "ring-2 ring-neon-yellow shadow-[0_0_12px_rgba(0,255,255,0.6)]" : "hover:ring-1 hover:ring-cyan-200"}`
                : "bg-pink-500 border-pink-400"
              }
              ${isValidTarget ? "ring-2 ring-neon-green animate-pulse" : ""}
            `}
            onClick={(e) => { e.stopPropagation(); handleClick(pointIdx); }}
          />
        ))}
        {absCount > 5 && (
          <span className="text-[9px] font-display text-foreground text-center">{absCount}</span>
        )}
      </div>
    );
  };

  const renderPoint = (pointIdx: number, isTop: boolean, colIdx: number) => {
    const isValidTarget = gs.validMoves.includes(pointIdx);
    const colorClass = pointIdx % 2 === 0 ? POINT_COLORS[0] : POINT_COLORS[1];

    return (
      <div
        key={pointIdx}
        className={`relative flex-1 h-full cursor-pointer ${isValidTarget ? "z-10" : ""}`}
        onClick={() => handleClick(pointIdx)}
      >
        {/* Triangle */}
        <div
          className={`absolute ${isTop ? "top-0" : "bottom-0"} left-0 right-0 h-[70%] ${colorClass} opacity-60`}
          style={{
            clipPath: isTop
              ? "polygon(0% 0%, 100% 0%, 50% 100%)"
              : "polygon(50% 0%, 0% 100%, 100% 100%)",
          }}
        />
        {/* Valid move indicator */}
        {isValidTarget && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className={`absolute ${isTop ? "bottom-1" : "top-1"} left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-neon-green/40 border border-neon-green animate-pulse`}
          />
        )}
        {/* Pieces */}
        {renderPieces(pointIdx, isTop)}
        {/* Point number */}
        <span className={`absolute ${isTop ? "bottom-[-14px]" : "top-[-14px]"} left-1/2 -translate-x-1/2 text-[7px] text-muted-foreground/50 font-mono`}>
          {pointIdx + 1}
        </span>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full w-full gap-2">
      {/* Header */}
      <div className="flex items-center justify-between rounded-lg bg-muted/50 neon-border px-3 py-1.5 text-sm flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-pink-400 font-display">AI: {gs.off[1]}/{TOTAL_PIECES}</span>
        </div>
        <span className={`text-xs font-display ${gs.turn === "player" ? "text-neon-yellow" : "text-pink-400"}`}>
          {gs.turn === "player" ? "YOUR TURN" : "AI THINKING..."}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-cyan-400 font-display">YOU: {gs.off[0]}/{TOTAL_PIECES}</span>
        </div>
      </div>

      {/* Dice display */}
      {gs.rolled && gs.dice.length > 0 && (
        <div className="flex justify-center gap-2">
          {gs.dice.map((d, i) => (
            <motion.div
              key={i}
              initial={{ rotate: 180, scale: 0 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ delay: i * 0.1 }}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-background border-2 border-neon-yellow/60 flex items-center justify-center font-display text-lg text-neon-yellow shadow-[0_0_10px_rgba(255,215,0,0.3)]"
            >
              {d}
            </motion.div>
          ))}
        </div>
      )}

      {/* Board */}
      <div className="flex-1 min-h-0 flex items-center justify-center px-1">
        <div className="w-full max-w-lg aspect-[3/2] rounded-xl border-2 border-neon-yellow/20 bg-gradient-to-br from-amber-950/80 via-amber-900/60 to-amber-950/80 shadow-[0_0_30px_rgba(255,215,0,0.08)] flex flex-col relative overflow-hidden">
          {/* Top half */}
          <div className="flex-1 flex relative">
            {/* Top-left 6 points */}
            <div className="flex flex-1 gap-px px-1 pt-1 relative">
              {topLeft.map((idx, col) => renderPoint(idx, true, col))}
            </div>
            {/* Bar */}
            <div
              className="w-8 sm:w-10 bg-amber-800/50 border-x border-neon-yellow/10 flex flex-col items-center justify-start pt-2 gap-1 cursor-pointer"
              onClick={() => gs.bar[1] > 0 ? null : gs.bar[0] > 0 ? handleClick(BAR_PLAYER) : null}
            >
              {gs.bar[1] > 0 && (
                <div className="flex flex-col items-center gap-0.5">
                  {Array.from({ length: Math.min(gs.bar[1], 4) }, (_, i) => (
                    <div key={i} className="w-4 h-4 rounded-full bg-pink-500 border border-pink-400" />
                  ))}
                  {gs.bar[1] > 4 && <span className="text-[8px] text-pink-400">{gs.bar[1]}</span>}
                </div>
              )}
            </div>
            {/* Top-right 6 points */}
            <div className="flex flex-1 gap-px px-1 pt-1 relative">
              {topRight.map((idx, col) => renderPoint(idx, true, col))}
            </div>
            {/* AI bearing off tray */}
            <div className="w-6 sm:w-8 bg-pink-900/20 border-l border-pink-400/20 flex flex-col items-center justify-start pt-1 gap-px">
              {gs.off[1] > 0 && (
                <>
                  {Array.from({ length: Math.min(gs.off[1], 8) }, (_, i) => (
                    <div key={i} className="w-4 h-1.5 rounded-sm bg-pink-500/60" />
                  ))}
                  <span className="text-[7px] text-pink-400/80 mt-0.5">{gs.off[1]}</span>
                </>
              )}
            </div>
          </div>

          {/* Center divider */}
          <div className="h-px bg-neon-yellow/10" />

          {/* Bottom half */}
          <div className="flex-1 flex relative">
            {/* Bottom-left 6 points */}
            <div className="flex flex-1 gap-px px-1 pb-1 relative">
              {botLeft.map((idx, col) => renderPoint(idx, false, col))}
            </div>
            {/* Bar */}
            <div
              className={`w-8 sm:w-10 bg-amber-800/50 border-x border-neon-yellow/10 flex flex-col items-center justify-end pb-2 gap-1 cursor-pointer
                ${gs.bar[0] > 0 && gs.turn === "player" && gs.rolled ? "ring-2 ring-neon-yellow/50" : ""}
              `}
              onClick={() => gs.bar[0] > 0 ? handleClick(BAR_PLAYER) : null}
            >
              {gs.bar[0] > 0 && (
                <div className="flex flex-col-reverse items-center gap-0.5">
                  {Array.from({ length: Math.min(gs.bar[0], 4) }, (_, i) => (
                    <div key={i} className={`w-4 h-4 rounded-full bg-cyan-400 border border-cyan-300 ${gs.selected === BAR_PLAYER ? "ring-2 ring-neon-yellow" : ""}`} />
                  ))}
                  {gs.bar[0] > 4 && <span className="text-[8px] text-cyan-400">{gs.bar[0]}</span>}
                </div>
              )}
            </div>
            {/* Bottom-right 6 points */}
            <div className="flex flex-1 gap-px px-1 pb-1 relative">
              {botRight.map((idx, col) => renderPoint(idx, false, col))}
            </div>
            {/* Player bearing off tray */}
            <div
              className={`w-6 sm:w-8 bg-cyan-900/20 border-l border-cyan-400/20 flex flex-col items-center justify-end pb-1 gap-px cursor-pointer
                ${gs.validMoves.includes(OFF) ? "ring-2 ring-neon-green animate-pulse" : ""}
              `}
              onClick={handleBearOff}
            >
              {gs.off[0] > 0 && (
                <>
                  {Array.from({ length: Math.min(gs.off[0], 8) }, (_, i) => (
                    <div key={i} className="w-4 h-1.5 rounded-sm bg-cyan-400/60" />
                  ))}
                  <span className="text-[7px] text-cyan-400/80 mt-0.5">{gs.off[0]}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pip count toggle */}
      <div className="flex justify-center">
        <button
          onClick={() => setShowPips(p => !p)}
          className="text-[9px] font-display text-muted-foreground/60 hover:text-muted-foreground transition-colors tracking-wider"
        >
          {showPips
            ? `📊 YOU: ${pipCount(gs.points, gs.bar, PLAYER)} pips · AI: ${pipCount(gs.points, gs.bar, AI)} pips`
            : "📊 SHOW PIP COUNT"
          }
        </button>
      </div>

      {/* Controls */}
      {gs.turn === "player" && !gs.rolled && !isOver && (
        <div className="text-center pb-1">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={rollDice}
            className="rounded-lg bg-neon-yellow px-8 py-2.5 font-display text-sm text-background tracking-wider hover:opacity-90 transition-opacity shadow-[0_0_15px_rgba(255,215,0,0.3)]"
          >
            🎲 ROLL DICE
          </motion.button>
        </div>
      )}

      {gs.turn === "player" && gs.rolled && !isOver && gs.dice.length > 0 && (
        <p className="text-center text-[10px] text-muted-foreground/70 pb-1">
          {gs.bar[0] > 0
            ? "Tap your piece on the bar to re-enter"
            : gs.selected !== null
              ? "Tap a highlighted point to move"
              : "Tap one of your pieces to select it"
          }
        </p>
      )}

      {/* Game over */}
      <AnimatePresence>
        {isOver && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center space-y-2 pb-2"
          >
            <p className={`font-display text-xl ${won ? "text-neon-green" : "text-destructive"}`}>
              {won ? (gs.off[1] === 0 ? "GAMMON!" : "YOU WIN!") : "AI WINS"}
            </p>
            <p className="text-xs text-muted-foreground">Score: {finalScore} · Hits: {gs.hits}</p>
            <button
              onClick={restart}
              className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90"
            >
              REMATCH
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {started && !isOver && <ControlHint controls="Tap piece → Tap destination" duration={5000} />}
    </div>
  );
}
