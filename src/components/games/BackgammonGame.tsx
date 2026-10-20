import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { BarChart3, Dices } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { playCapture, playDiceRoll, playGameOver, playMove, playScore, playVictory, playWhoosh } from "@/lib/game-sounds";
import { useSpaceStart } from "@/hooks/use-space-start";
import type { DifficultyLevel } from "@/hooks/use-difficulty";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import { Button } from "@/components/ui/button";
import DifficultyPicker from "./DifficultyPicker";
import ControlHint from "./ControlHint";
import GameOverScreen from "./GameOverScreen";
import {
  TOTAL_PIECES, PLAYER, AI, BAR_PLAYER, BAR_AI, OFF,
  type GameState, type PieceOwner, type TurnMove,
  newState, applyMovePure, getLegalTurnMoves,
} from "@/lib/backgammon-logic";

const DIFF_BONUS: Record<DifficultyLevel, number> = { chill: 1, normal: 1.35, hard: 1.8, insane: 2.5 };
const TOP_LEFT = [11, 10, 9, 8, 7, 6];
const TOP_RIGHT = [5, 4, 3, 2, 1, 0];
const BOTTOM_LEFT = [12, 13, 14, 15, 16, 17];
const BOTTOM_RIGHT = [18, 19, 20, 21, 22, 23];
const AI_OFF_KEY = 100;
const PLAYER_OFF_KEY = 101;

function rollPair(): [number, number] {
  return [Math.ceil(Math.random() * 6), Math.ceil(Math.random() * 6)];
}

function expandedDice([a, b]: [number, number]): number[] {
  return a === b ? [a, a, a, a] : [a, b];
}

function pipCount(points: number[], bar: [number, number], who: PieceOwner): number {
  let pips = (who === PLAYER ? bar[0] : bar[1]) * 25;
  for (let i = 0; i < 24; i++) {
    if (who === PLAYER && points[i] > 0) pips += points[i] * (24 - i);
    if (who === AI && points[i] < 0) pips += Math.abs(points[i]) * (i + 1);
  }
  return pips;
}

function Die({ value, delay = 0, tone = "cream" }: { value: number; delay?: number; tone?: "cream" | "black" }) {
  const pipLayouts: Record<number, number[]> = {
    1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
  };
  return (
    <div
      className={`gammon-die animate-gammon-die grid h-9 w-9 grid-cols-3 grid-rows-3 gap-1 rounded-lg border p-1.5 ${tone === "black" ? "border-primary/60 invert" : "border-neon-yellow/45"}`}
      style={{ animationDelay: `${delay}ms` }}
      aria-label={`Die showing ${value}`}
    >
      {Array.from({ length: 9 }, (_, index) => (
        <span key={index} className={pipLayouts[value].includes(index) ? "gammon-pip rounded-full" : "opacity-0"} />
      ))}
    </div>
  );
}

function Checker({ owner, selected = false, moving = false }: { owner: PieceOwner; selected?: boolean; moving?: boolean }) {
  return (
    <div
      className={`gammon-checker relative aspect-square w-full rounded-full border-2 ${owner === PLAYER ? "gammon-checker-player" : "gammon-checker-ai"} ${selected ? "ring-2 ring-neon-yellow ring-offset-1 ring-offset-background" : ""}`}
      style={{ filter: moving ? "brightness(1.12)" : undefined }}
    />
  );
}

function chooseAiMove(state: GameState, difficulty: DifficultyLevel): TurnMove | null {
  const moves = getLegalTurnMoves(state, AI);
  if (moves.length === 0) return null;
  if (difficulty === "chill") return moves[Math.floor(Math.random() * moves.length)];
  const ranked = moves.map(move => {
    let score = 0;
    if (move.to === OFF) score += 60;
    else {
      if (state.points[move.to] === 1) score += 38;
      if (state.points[move.to] === -1) score += 24;
      if (state.points[move.to] === 0 && (difficulty === "hard" || difficulty === "insane")) score -= 12;
    }
    if (move.from !== BAR_AI) score += (23 - move.from) * 0.55;
    if (difficulty !== "insane") score += Math.random() * 7;
    return { move, score };
  });
  ranked.sort((a, b) => b.score - a.score);
  return ranked[0].move;
}

export default function BackgammonGame({ onGameOver }: GameComponentProps) {
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("normal");
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const aiTimerRef = useRef<number | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const pointRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const [started, setStarted] = useState(false);
  const [gs, setGs] = useState<GameState>(newState);
  const [opening, setOpening] = useState(false);
  const [openingDice, setOpeningDice] = useState<[number, number] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showPips, setShowPips] = useState(false);
  const [moving, setMoving] = useState<{ fromX: number; fromY: number; toX: number; toY: number; owner: PieceOwner } | null>(null);
  const [motionLocked, setMotionLocked] = useState(false);

  const won = gs.off[0] >= TOTAL_PIECES;
  const lost = gs.off[1] >= TOTAL_PIECES;
  const isOver = won || lost;
  const legalMoves = useMemo(() => gs.rolled ? getLegalTurnMoves(gs, gs.turn === "player" ? PLAYER : AI) : [], [gs]);
  const legalSources = useMemo(() => new Set(legalMoves.map(move => move.from)), [legalMoves]);
  const selectedMoves = useMemo(() => legalMoves.filter(move => move.from === gs.selected), [legalMoves, gs.selected]);
  const legalTargets = useMemo(() => new Set(selectedMoves.map(move => move.to)), [selectedMoves]);
  const playerPips = pipCount(gs.points, gs.bar, PLAYER);
  const aiPips = pipCount(gs.points, gs.bar, AI);
  const finalScore = useMemo(() => {
    if (!isOver) return 0;
    const base = won ? 500 + gs.off[0] * 50 + (gs.off[1] === 0 ? 200 : 0) + gs.hits * 10 : gs.hits * 10;
    return Math.round(base * DIFF_BONUS[difficulty]);
  }, [difficulty, gs.hits, gs.off, isOver, won]);

  const pointCenter = useCallback((key: number) => {
    const point = pointRefs.current.get(key);
    const board = boardRef.current;
    if (!point || !board) return null;
    const p = point.getBoundingClientRect();
    const b = board.getBoundingClientRect();
    return { x: p.left + p.width / 2 - b.left, y: p.top + p.height / 2 - b.top };
  }, []);

  const announcePass = useCallback((nextTurn: "player" | "ai") => {
    setNotice("NO LEGAL MOVES");
    playWhoosh();
    aiTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      setGs(previous => ({ ...previous, turn: nextTurn, rolled: false, dice: [], selected: null, validMoves: [] }));
    }, 900);
  }, []);

  const commitMove = useCallback((move: TurnMove, who: PieceOwner) => {
    setGs(previous => {
      const beforeHits = previous.hits;
      const next = applyMovePure(previous, move.from, move.to, who, move.die);
      if (move.to === OFF) playScore();
      else if (next.hits > beforeHits) playCapture();
      else playMove();
      return { ...next, selected: null, validMoves: [] };
    });
    setMotionLocked(false);
    setMoving(null);
  }, []);

  const animateMove = useCallback((move: TurnMove, who: PieceOwner) => {
    if (motionLocked) return;
    const from = pointCenter(move.from);
    const offKey = who === PLAYER ? PLAYER_OFF_KEY : AI_OFF_KEY;
    const to = pointCenter(move.to === OFF ? offKey : move.to);
    if (!from || !to) {
      commitMove(move, who);
      return;
    }
    setMotionLocked(true);
    setMoving({ fromX: from.x, fromY: from.y, toX: to.x, toY: to.y, owner: who });
    window.setTimeout(() => commitMove(move, who), 430);
  }, [commitMove, motionLocked, pointCenter]);

  const beginOpeningRoll = useCallback(() => {
    setOpening(true);
    setNotice("OPENING ROLL");
    const attempt = () => {
      const pair = rollPair();
      setOpeningDice(pair);
      playDiceRoll();
      if (pair[0] === pair[1]) {
        setNotice("TIE — ROLL AGAIN");
        aiTimerRef.current = window.setTimeout(attempt, 950);
        return;
      }
      const playerStarts = pair[0] > pair[1];
      setNotice(playerStarts ? "YOU OPEN" : "AI OPENS");
      aiTimerRef.current = window.setTimeout(() => {
        setOpening(false);
        setOpeningDice(null);
        setNotice(null);
        setGs(previous => ({ ...previous, turn: playerStarts ? "player" : "ai", rolled: true, dice: [pair[0], pair[1]] }));
      }, 900);
    };
    aiTimerRef.current = window.setTimeout(attempt, 350);
  }, []);

  const restart = useCallback(() => {
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    savedRef.current = false;
    startRef.current = Date.now();
    setGs(newState());
    setStarted(true);
    setMoving(null);
    setMotionLocked(false);
    beginOpeningRoll();
  }, [beginOpeningRoll]);

  useSpaceStart(restart, !started || isOver);

  useEffect(() => () => {
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
  }, []);

  useEffect(() => {
    if (!isOver || savedRef.current) return;
    savedRef.current = true;
    if (won) playVictory(); else playGameOver();
    onGameOver(finalScore, Math.round((Date.now() - startRef.current) / 1000), won);
  }, [finalScore, isOver, onGameOver, won]);

  const rollDice = useCallback(() => {
    if (motionLocked || gs.turn !== "player" || gs.rolled) return;
    const dice = expandedDice(rollPair());
    playDiceRoll();
    setGs(previous => ({ ...previous, dice, rolled: true, selected: null, validMoves: [] }));
  }, [gs.rolled, gs.turn, motionLocked]);

  useEffect(() => {
    if (!started || opening || isOver || motionLocked || !gs.rolled) return;
    if (legalMoves.length > 0 || gs.dice.length === 0) return;
    announcePass(gs.turn === "player" ? "ai" : "player");
  }, [announcePass, gs.dice.length, gs.rolled, gs.turn, isOver, legalMoves.length, motionLocked, opening, started]);

  useEffect(() => {
    if (!started || opening || isOver || gs.turn !== "ai" || gs.rolled || notice) return;
    aiTimerRef.current = window.setTimeout(() => {
      const dice = expandedDice(rollPair());
      playDiceRoll();
      setGs(previous => ({ ...previous, dice, rolled: true }));
    }, 550);
    return () => { if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current); };
  }, [gs.rolled, gs.turn, isOver, notice, opening, started]);

  useEffect(() => {
    if (opening || isOver || motionLocked || gs.turn !== "ai" || !gs.rolled || legalMoves.length === 0) return;
    const move = chooseAiMove(gs, difficulty);
    if (!move) return;
    aiTimerRef.current = window.setTimeout(() => animateMove(move, AI), 480);
    return () => { if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current); };
  }, [animateMove, difficulty, gs, isOver, legalMoves.length, motionLocked, opening]);

  useEffect(() => {
    if (motionLocked || !gs.rolled || gs.dice.length > 0 || isOver) return;
    const nextTurn = gs.turn === "player" ? "ai" : "player";
    aiTimerRef.current = window.setTimeout(() => setGs(previous => ({ ...previous, turn: nextTurn, rolled: false, selected: null, validMoves: [] })), 320);
    return () => { if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current); };
  }, [gs.dice.length, gs.rolled, gs.turn, isOver, motionLocked]);

  const handlePoint = useCallback((index: number) => {
    if (motionLocked || opening || gs.turn !== "player" || !gs.rolled || isOver) return;
    const destination = selectedMoves.find(move => move.to === index);
    if (destination) {
      animateMove(destination, PLAYER);
      return;
    }
    if (legalSources.has(index)) {
      setGs(previous => ({ ...previous, selected: index, validMoves: legalMoves.filter(move => move.from === index).map(move => move.to) }));
      return;
    }
    setGs(previous => ({ ...previous, selected: null, validMoves: [] }));
  }, [animateMove, gs.rolled, gs.turn, isOver, legalMoves, legalSources, motionLocked, opening, selectedMoves]);

  const handleBearOff = useCallback(() => {
    const move = selectedMoves.find(candidate => candidate.to === OFF);
    if (move) animateMove(move, PLAYER);
  }, [animateMove, selectedMoves]);

  const playableSources = useMemo(() => [...legalSources], [legalSources]);
  const teslaCursorRef = useRef(0);
  useTeslaInput({
    onUp: () => {
      if (playableSources.length === 0) return;
      teslaCursorRef.current = (teslaCursorRef.current - 1 + playableSources.length) % playableSources.length;
      handlePoint(playableSources[teslaCursorRef.current]);
    },
    onDown: () => {
      if (playableSources.length === 0) return;
      teslaCursorRef.current = (teslaCursorRef.current + 1) % playableSources.length;
      handlePoint(playableSources[teslaCursorRef.current]);
    },
    onConfirm: () => {
      if (!gs.rolled) rollDice();
      else if (selectedMoves[0]) selectedMoves[0].to === OFF ? handleBearOff() : handlePoint(selectedMoves[0].to);
    },
  }, started && !isOver && !opening);

  const renderPieces = (pointIndex: number, top: boolean) => {
    const value = gs.points[pointIndex];
    const total = Math.abs(value);
    if (total === 0) return null;
    const owner = value > 0 ? PLAYER : AI;
    const visible = Math.min(total, 5);
    const compressed = total >= 5;
    return (
      <div className={`absolute inset-x-[10%] ${top ? "top-1" : "bottom-1"} flex ${top ? "flex-col" : "flex-col-reverse"} items-center`}>
        {Array.from({ length: visible }, (_, index) => (
          <motion.div
            key={index}
            layout
            initial={{ scale: 0.86, opacity: 0 }}
            animate={{ scale: gs.selected === pointIndex && index === visible - 1 ? 1.08 : 1, opacity: 1, y: gs.selected === pointIndex && index === visible - 1 ? (top ? -3 : 3) : 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            className={`relative z-[1] w-full ${index > 0 ? (compressed ? "-mt-[18%]" : "-mt-[5%]") : ""}`}
            onClick={event => { event.stopPropagation(); handlePoint(pointIndex); }}
          >
            <Checker owner={owner} selected={gs.selected === pointIndex && index === visible - 1} />
          </motion.div>
        ))}
        {total > 5 && <span className={`absolute left-1/2 z-10 -translate-x-1/2 rounded-full bg-background/90 px-1.5 py-0.5 font-display text-[8px] text-foreground ${top ? "bottom-0" : "top-0"}`}>×{total}</span>}
      </div>
    );
  };

  const renderPoint = (pointIndex: number, top: boolean) => {
    const valid = legalTargets.has(pointIndex);
    const source = legalSources.has(pointIndex);
    return (
      <div
        key={pointIndex}
        ref={element => { if (element) pointRefs.current.set(pointIndex, element); }}
        className={`relative h-full min-w-0 flex-1 cursor-pointer ${source ? "brightness-110" : ""}`}
        onClick={() => handlePoint(pointIndex)}
      >
        <div
          className={`absolute inset-x-[5%] h-[82%] ${top ? "top-0" : "bottom-0"} ${pointIndex % 2 === 0 ? "bg-primary/24" : "bg-neon-yellow/30"}`}
          style={{ clipPath: top ? "polygon(0 0,100% 0,50% 100%)" : "polygon(50% 0,0 100%,100% 100%)" }}
        />
        {valid && <motion.span initial={{ scale: 0 }} animate={{ scale: [0.8, 1.15, 1] }} className={`absolute left-1/2 z-20 h-3 w-3 -translate-x-1/2 rounded-full border border-neon-green bg-neon-green/55 shadow-[0_0_10px_hsl(var(--neon-green)/0.8)] ${top ? "bottom-2" : "top-2"}`} />}
        {renderPieces(pointIndex, top)}
      </div>
    );
  };

  const renderBarPieces = (owner: PieceOwner) => {
    const amount = owner === PLAYER ? gs.bar[0] : gs.bar[1];
    return Array.from({ length: Math.min(amount, 4) }, (_, index) => (
      <div key={index} className="w-5"><Checker owner={owner} selected={owner === PLAYER && gs.selected === BAR_PLAYER && index === Math.min(amount, 4) - 1} /></div>
    ));
  };

  if (!started) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 py-5 text-center">
        <div className="flex gap-2" aria-hidden="true"><Die value={5} /><Die value={3} delay={100} tone="black" /></div>
        <div>
          <h2 className="font-display text-3xl text-foreground">GLOW GAMMON</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">Tournament rules on a precision neon board. Win the opening roll and race every checker home.</p>
        </div>
        <DifficultyPicker value={difficulty} onChange={setDifficulty} />
        <Button onClick={restart} className="bg-neon-yellow px-8 font-display tracking-wider text-background hover:bg-neon-yellow/90">PLAY</Button>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full touch-none flex-col gap-2 overflow-hidden">
      <div className="grid flex-shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg bg-muted/55 px-3 py-1.5 text-xs neon-border">
        <span className="font-display text-neon-yellow">AI · {gs.off[1]}/15</span>
        <span className={`font-display text-[10px] tracking-wider ${gs.turn === "player" ? "text-primary" : "text-neon-yellow"}`}>{opening ? "OPENING ROLL" : gs.turn === "player" ? "YOUR TURN" : "AI THINKING"}</span>
        <span className="text-right font-display text-primary">YOU · {gs.off[0]}/15</span>
      </div>

      <div className="flex min-h-[42px] flex-shrink-0 items-center justify-between px-1">
        <div className="flex items-center gap-1.5">
          {(openingDice ?? (gs.rolled && gs.dice.length ? [gs.dice[0], gs.dice[1] ?? gs.dice[0]] : null))?.map((die, index) => (
            <Die key={`${gs.turn}-${die}-${index}-${gs.dice.length}`} value={die} delay={index * 90} tone={!opening && gs.turn === "player" ? "black" : "cream"} />
          ))}
          {gs.rolled && gs.dice.length === 4 && <span className="ml-1 rounded border border-neon-yellow/35 bg-neon-yellow/10 px-1.5 py-1 font-display text-[8px] text-neon-yellow">DOUBLE ×4</span>}
        </div>
        {gs.turn === "player" && !gs.rolled && !opening && !isOver && (
          <Button size="sm" onClick={rollDice} className="h-8 bg-neon-yellow font-display text-[10px] tracking-wider text-background hover:bg-neon-yellow/90"><Dices />ROLL</Button>
        )}
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-0.5">
        <div ref={boardRef} className="gammon-board relative flex aspect-[1.48/1] max-h-full w-full max-w-xl flex-col overflow-hidden rounded-lg border-2 border-neon-yellow/30">
          <div className="flex min-h-0 flex-1 border-b border-neon-yellow/15">
            <div className="relative flex min-w-0 flex-1 gap-px px-1 pt-5">{TOP_LEFT.map(index => renderPoint(index, true))}<div className="absolute inset-x-1 top-1 flex justify-around">{TOP_LEFT.map(index => <span key={index} className="w-full text-center font-mono text-[7px] text-muted-foreground/60">{index + 1}</span>)}</div></div>
            <div ref={element => { if (element) pointRefs.current.set(BAR_AI, element); }} className="flex w-8 flex-col items-center gap-0.5 border-x border-neon-yellow/15 bg-muted/60 pt-5" onClick={() => handlePoint(BAR_PLAYER)}>{renderBarPieces(AI)}</div>
            <div className="relative flex min-w-0 flex-1 gap-px px-1 pt-5">{TOP_RIGHT.map(index => renderPoint(index, true))}<div className="absolute inset-x-1 top-1 flex justify-around">{TOP_RIGHT.map(index => <span key={index} className="w-full text-center font-mono text-[7px] text-muted-foreground/60">{index + 1}</span>)}</div></div>
            <div ref={element => { if (element) pointRefs.current.set(AI_OFF_KEY, element); }} className="flex w-5 flex-col items-center gap-px border-l border-neon-yellow/15 bg-muted/30 pt-2">{Array.from({ length: Math.min(gs.off[1], 8) }, (_, index) => <span key={index} className="h-1.5 w-3 rounded-sm bg-foreground/70" />)}</div>
          </div>
          <div className="flex min-h-0 flex-1">
            <div className="relative flex min-w-0 flex-1 gap-px px-1 pb-5">{BOTTOM_LEFT.map(index => renderPoint(index, false))}<div className="absolute inset-x-1 bottom-1 flex justify-around">{BOTTOM_LEFT.map(index => <span key={index} className="w-full text-center font-mono text-[7px] text-muted-foreground/60">{index + 1}</span>)}</div></div>
            <div ref={element => { if (element) pointRefs.current.set(BAR_PLAYER, element); }} className={`flex w-8 flex-col-reverse items-center gap-0.5 border-x border-neon-yellow/15 bg-muted/60 pb-5 ${gs.bar[0] > 0 ? "ring-1 ring-inset ring-primary/60" : ""}`} onClick={() => handlePoint(BAR_PLAYER)}>{renderBarPieces(PLAYER)}</div>
            <div className="relative flex min-w-0 flex-1 gap-px px-1 pb-5">{BOTTOM_RIGHT.map(index => renderPoint(index, false))}<div className="absolute inset-x-1 bottom-1 flex justify-around">{BOTTOM_RIGHT.map(index => <span key={index} className="w-full text-center font-mono text-[7px] text-muted-foreground/60">{index + 1}</span>)}</div></div>
            <div ref={element => { if (element) pointRefs.current.set(PLAYER_OFF_KEY, element); }} className={`flex w-5 cursor-pointer flex-col-reverse items-center gap-px border-l border-primary/15 bg-muted/30 pb-2 ${legalTargets.has(OFF) ? "ring-2 ring-inset ring-neon-green" : ""}`} onClick={handleBearOff}>{Array.from({ length: Math.min(gs.off[0], 8) }, (_, index) => <span key={index} className="h-1.5 w-3 rounded-sm bg-background ring-1 ring-primary/50" />)}</div>
          </div>

          {moving && (
            <motion.div
              className="pointer-events-none absolute left-0 top-0 z-50 w-[8%]"
              initial={{ x: moving.fromX - 12, y: moving.fromY - 12, scale: 1 }}
              animate={{ x: [moving.fromX - 12, (moving.fromX + moving.toX) / 2 - 12, moving.toX - 12], y: [moving.fromY - 12, Math.min(moving.fromY, moving.toY) - 30, moving.toY - 12], scale: [1, 1.16, 1] }}
              transition={{ duration: 0.42, ease: [0.22, 0.8, 0.3, 1] }}
            ><Checker owner={moving.owner} moving /></motion.div>
          )}
          {notice && <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="pointer-events-none absolute inset-x-6 top-1/2 z-[60] -translate-y-1/2 rounded-md border border-neon-yellow/45 bg-background/90 px-4 py-2 text-center font-display text-xs tracking-widest text-neon-yellow shadow-[0_0_24px_hsl(var(--neon-yellow)/0.25)]">{notice}</motion.div>}
        </div>
      </div>

      <div className="flex flex-shrink-0 items-center justify-center">
        <Button variant="ghost" size="sm" onClick={() => setShowPips(value => !value)} className="h-7 font-display text-[9px] tracking-wider text-muted-foreground"><BarChart3 />{showPips ? `YOU ${playerPips} · AI ${aiPips}` : "PIP COUNT"}</Button>
      </div>

      {gs.turn === "player" && gs.rolled && !isOver && !notice && <p className="pb-1 text-center text-[10px] text-muted-foreground">{gs.bar[0] > 0 ? "Re-enter from the bar first" : gs.selected === null ? "Select a glowing checker" : "Choose a marked point"}</p>}

      {isOver && (
        <div className="absolute inset-0 z-[70] overflow-y-auto bg-background/95 p-3 scrollbar-hide">
          <GameOverScreen gameId="backgammon" score={finalScore} isWin={won} statLine={`${won && gs.off[1] === 0 ? "Gammon · " : ""}${gs.hits} hits · ${playerPips} pips · ${difficulty}`} onRestart={restart} skipSave />
        </div>
      )}
      {!isOver && <div className="hidden sm:block"><ControlHint controls="Tap checker → marked point" duration={5000} /></div>}
    </div>
  );
}