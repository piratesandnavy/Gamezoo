import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Diamond } from "lucide-react";
import type { GameComponentProps } from "@/pages/GamePage";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { spendGemsOnConsumable } from "@/lib/gem-store";
import { useTeslaInput } from "@/hooks/use-tesla-input";
import {
  playMove as playCardPlace,
  playFlip as playCardFlip,
  playFoundation,
  playInvalid,
  playVictory as playWin,
  playShuffle } from
"@/lib/game-sounds";

const SUITS = ["♠", "♥", "♦", "♣"] as const;
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
type Card = {suit: string;rank: string;red: boolean;faceUp: boolean;};

function seedFrom(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/**
 * Duel deals are seeded by the challenge id so both players get the identical shuffle.
 * Only applies to a live Solitaire challenge whose creator hasn't already locked a score
 * from an earlier (unseeded) game — otherwise a normal random deal is used.
 */
async function getDealSeed(): Promise<string | null> {
  try {
    const id = localStorage.getItem("gamezoo_active_challenge");
    if (!id) return null;
    const { data } = await supabase
      .from("challenges")
      .select("game_id, status, expires_at, challenger_score, challenger_message")
      .eq("id", id)
      .maybeSingle();
    if (!data || data.game_id !== "solitaire") return null;
    if (data.status !== "open" && data.status !== "accepted") return null;
    if (new Date(data.expires_at).getTime() < Date.now()) return null;
    // "Beat my score" challenges were created from an unseeded run: can't share that deal.
    if (data.challenger_score != null) return null;
    return `duel:${id}`;
  } catch { return null; }
}
/** Score: 20 per foundation card, +500 win bonus, minus 1 per move, + speed bonus on wins. */
function computeScore(foundationCards: number, moves: number, seconds: number, won: boolean) {
  const base = foundationCards * 20 - moves;
  const bonus = won ? 500 + Math.max(0, 600 - seconds) : 0;
  return Math.max(0, base + bonus);
}

function createDeck(seed?: string | null): Card[] {
  const rand = seed ? mulberry32(seedFrom(seed)) : Math.random;
  const deck: Card[] = [];
  SUITS.forEach((s) =>
  RANKS.forEach((r) =>
  deck.push({ suit: s, rank: r, red: s === "♥" || s === "♦", faceUp: false })
  )
  );
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function rankVal(r: string): number {
  return RANKS.indexOf(r);
}

const SUIT_FOUNDATION_MAP: Record<string, number> = { "♠": 0, "♥": 1, "♦": 2, "♣": 3 };
const AUTO_SORT_COST = 100;

export default function SolitaireGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const { user, refreshProfile } = useAuth();
  const [started, setStarted] = useState(false);
  const [columns, setColumns] = useState<Card[][]>([]);
  const [stock, setStock] = useState<Card[]>([]);
  const [waste, setWaste] = useState<Card[]>([]);
  const [foundations, setFoundations] = useState<Card[][]>([[], [], [], []]);
  const [selected, setSelected] = useState<{from: string;col?: number;idx?: number;} | null>(null);
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [lockedScore, setLockedScore] = useState<number | null>(null);
  const [sortBuying, setSortBuying] = useState(false);
  const lastTapRef = useRef<{col: number;idx: number;time: number;} | null>(null);
  const [dealSeed, setDealSeed] = useState<string | null>(null);
  const [teslaCursor, setTeslaCursor] = useState(0); // 0-6 = columns, 7 = waste/stock

  // Tesla: scroll to cycle columns, press to interact
  useTeslaInput({
    onUp: () => setTeslaCursor((c) => c <= 0 ? 7 : c - 1),
    onDown: () => setTeslaCursor((c) => c >= 7 ? 0 : c + 1),
    onLeft: () => setTeslaCursor((c) => c <= 0 ? 7 : c - 1),
    onRight: () => setTeslaCursor((c) => c >= 7 ? 0 : c + 1),
    onConfirm: () => {
      if (teslaCursor === 7) {
        // Interact with stock/waste
        if (waste.length > 0) {
          handleWasteClick();
        } else {
          drawCard();
        }
      } else {
        // Click on last face-up card in column
        const col = columns[teslaCursor];
        if (col.length > 0) {
          const lastFaceUp = col.length - 1;
          handleColumnClick(teslaCursor, lastFaceUp);
        }
      }
    }
  }, started);

  // Timer
  useEffect(() => {
    if (!started) return;
    const interval = setInterval(() => setElapsed(Math.round((Date.now() - startRef.current) / 1000)), 1000);
    return () => clearInterval(interval);
  }, [started]);

  const deal = useCallback(async () => {
    const seed = await getDealSeed();
    setDealSeed(seed);
    const deck = createDeck(seed);
    const cols: Card[][] = Array.from({ length: 7 }, () => []);
    let di = 0;
    for (let c = 0; c < 7; c++)
    for (let r = 0; r <= c; r++) {
      deck[di].faceUp = r === c;
      cols[c].push(deck[di]);
      di++;
    }
    setColumns(cols);
    setStock(deck.slice(di));
    setWaste([]);
    setFoundations([[], [], [], []]);
    setMoves(0);
    setElapsed(0);
    setLockedScore(null);
    startRef.current = Date.now();
    savedRef.current = false;
    setStarted(true);
    playShuffle();
  }, []);

  const drawCard = () => {
    if (stock.length === 0) {
      setStock([...waste].reverse().map((c) => ({ ...c, faceUp: false })));
      setWaste([]);
      return;
    }
    const card = { ...stock[stock.length - 1], faceUp: true };
    setStock(stock.slice(0, -1));
    setWaste([...waste, card]);
    playCardFlip();
  };

  const canStack = (card: Card, target: Card | undefined, toFoundation: boolean): boolean => {
    if (toFoundation) {
      if (!target) return card.rank === "A";
      return card.suit === target.suit && rankVal(card.rank) === rankVal(target.rank) + 1;
    }
    if (!target) return card.rank === "K";
    return card.red !== target.red && rankVal(card.rank) === rankVal(target.rank) - 1;
  };

  // Auto-send to foundation on double-click
  const autoFoundation = (card: Card, source: "waste" | "column", colIdx?: number) => {
    const fIdx = SUIT_FOUNDATION_MAP[card.suit];
    const top = foundations[fIdx].length > 0 ? foundations[fIdx][foundations[fIdx].length - 1] : undefined;
    if (canStack(card, top, true)) {
      const newF = foundations.map((f) => [...f]);
      newF[fIdx].push(card);
      setFoundations(newF);
      if (source === "waste") {
        setWaste(waste.slice(0, -1));
      } else {
        const newCols = columns.map((c) => [...c]);
        newCols[colIdx!].pop();
        if (newCols[colIdx!].length > 0) newCols[colIdx!][newCols[colIdx!].length - 1].faceUp = true;
        setColumns(newCols);
      }
      setMoves((m) => m + 1);
      setSelected(null);
      playFoundation();
      return true;
    }
    return false;
  };

  const handleColumnClick = (colIdx: number, cardIdx: number) => {
    const col = columns[colIdx];
    if (cardIdx < col.length && !col[cardIdx].faceUp) return;

    if (selected) {
      let cards: Card[] = [];
      if (selected.from === "waste") cards = [waste[waste.length - 1]];else
      if (selected.from === "column") cards = columns[selected.col!].slice(selected.idx!);

      if (cards.length > 0) {
        const target = col.length > 0 ? col[col.length - 1] : undefined;
        if (canStack(cards[0], target, false)) {
          const newCols = columns.map((c) => [...c]);
          newCols[colIdx].push(...cards);
          if (selected.from === "waste") setWaste(waste.slice(0, -1));else
          if (selected.from === "column") {
            newCols[selected.col!] = newCols[selected.col!].slice(0, selected.idx!);
            if (newCols[selected.col!].length > 0)
            newCols[selected.col!][newCols[selected.col!].length - 1].faceUp = true;
          }
          setColumns(newCols);
          setMoves((m) => m + 1);
          setSelected(null);
          playCardPlace();
          return;
        }
      }
      setSelected(null);
      playInvalid();
    } else {
      if (col[cardIdx]?.faceUp) setSelected({ from: "column", col: colIdx, idx: cardIdx });
    }
  };

  const handleColumnDoubleClick = (colIdx: number, cardIdx: number) => {
    const col = columns[colIdx];
    if (cardIdx !== col.length - 1 || !col[cardIdx].faceUp) return;
    autoFoundation(col[cardIdx], "column", colIdx);
  };

  const handleWasteClick = () => {
    if (waste.length === 0) return;
    if (selected?.from === "waste") {
      autoFoundation(waste[waste.length - 1], "waste");
      return;
    }
    setSelected({ from: "waste" });
  };

  const handleFoundationClick = (fIdx: number) => {
    if (!selected) return;
    let card: Card | undefined;
    if (selected.from === "waste") card = waste[waste.length - 1];else
    if (selected.from === "column") {
      const col = columns[selected.col!];
      card = col[col.length - 1];
      if (selected.idx! < col.length - 1) {
        setSelected(null);
        return;
      }
    }
    if (!card) {
      setSelected(null);
      return;
    }
    const top = foundations[fIdx].length > 0 ? foundations[fIdx][foundations[fIdx].length - 1] : undefined;
    if (canStack(card, top, true)) {
      const newF = foundations.map((f) => [...f]);
      newF[fIdx].push(card);
      setFoundations(newF);
      if (selected.from === "waste") setWaste(waste.slice(0, -1));else
      {
        const newCols = columns.map((c) => [...c]);
        newCols[selected.col!].pop();
        if (newCols[selected.col!].length > 0)
        newCols[selected.col!][newCols[selected.col!].length - 1].faceUp = true;
        setColumns(newCols);
      }
      setMoves((m) => m + 1);
      playFoundation();
    }
    setSelected(null);
  };

  // Send foundation card back to a legal tableau column
  const handleFoundationReturn = (fIdx: number) => {
    const pile = foundations[fIdx];
    if (pile.length === 0) return;
    const card = pile[pile.length - 1];
    // Find a legal column
    for (let ci = 0; ci < columns.length; ci++) {
      const col = columns[ci];
      const target = col.length > 0 ? col[col.length - 1] : undefined;
      if (canStack(card, target, false)) {
        const newF = foundations.map((f) => [...f]);
        newF[fIdx] = newF[fIdx].slice(0, -1);
        const newCols = columns.map((c) => [...c]);
        newCols[ci].push(card);
        setFoundations(newF);
        setColumns(newCols);
        setMoves((m) => m + 1);
        playCardPlace();
        return;
      }
    }
    playInvalid();
  };

  const handleEmptyColumnClick = (colIdx: number) => {
    if (!selected) return;
    handleColumnClick(colIdx, 0);
  };

  // Check if all cards are face-up (auto-sort eligible)
  const allFaceUp = started && stock.length === 0 && waste.length === 0 &&
  columns.every((col) => col.every((c) => c.faceUp));
  const totalFoundationCards = foundations.reduce((sum, f) => sum + f.length, 0);
  const showAutoSort = allFaceUp && totalFoundationCards < 52;

  // Auto-sort: move all remaining cards to foundations
  const handleAutoSort = async () => {
    if (!user) return;
    setSortBuying(true);
    const result = await spendGemsOnConsumable(user.id, "hint", user.gems); // Using hint cost pattern
    // Actually we do a direct deduction
    if (user.gems < AUTO_SORT_COST) {
      setSortBuying(false);
      playInvalid();
      return;
    }
    const { error } = await (await import("@/integrations/supabase/client")).supabase.
    from("profiles").
    update({ gems: user.gems - AUTO_SORT_COST }).
    eq("user_id", user.id);
    if (error) {
      setSortBuying(false);
      playInvalid();
      return;
    }
    await refreshProfile();
    // Fill all foundations to 13
    const newF: Card[][] = [[], [], [], []];
    const allCards = [...columns.flat()];
    for (const card of allCards) {
      const fIdx = SUIT_FOUNDATION_MAP[card.suit];
      newF[fIdx].push(card);
    }
    // Sort each foundation by rank
    newF.forEach((f) => f.sort((a, b) => rankVal(a.rank) - rankVal(b.rank)));
    // Merge with existing foundations
    const mergedF = foundations.map((f, i) => [...f, ...newF[i]]);
    setFoundations(mergedF);
    setColumns(Array.from({ length: 7 }, () => []));
    setSortBuying(false);
    playFoundation();
  };

  const won = foundations.every((f) => f.length === 13);
  useEffect(() => {
    if (won && !savedRef.current) {
      savedRef.current = true;
      playWin();
      const secs = Math.round((Date.now() - startRef.current) / 1000);
      const finalScore = computeScore(52, moves, secs, true);
      setLockedScore(finalScore);
      onGameOver(finalScore, secs);
    }
  }, [won, moves, onGameOver]);

  const lockScore = () => {
    if (savedRef.current || !started) return;
    savedRef.current = true;
    const secs = Math.round((Date.now() - startRef.current) / 1000);
    const finalScore = computeScore(totalFoundationCards, moves, secs, false);
    setLockedScore(finalScore);
    onGameOver(finalScore, secs);
  };

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  // Card component
  const CardFace = ({ card, isSelected, small }: {card: Card;isSelected?: boolean;small?: boolean;}) =>
  <div
    className={`
        ${small ? "w-9 h-[3.25rem] text-[10px] sm:w-10 sm:h-14 sm:text-sm" : "w-[2.5rem] h-[3.5rem] text-[11px] sm:w-14 sm:h-[4.75rem] sm:text-lg"}
        rounded-lg border-2 font-bold flex flex-col justify-between p-1 select-none transition-all duration-150
        ${isSelected ?
    "border-neon-yellow shadow-[0_0_12px_hsl(var(--neon-yellow)/0.5)] scale-105 z-10" :
    "border-border/40 hover:border-primary/60"}
        ${
    card.red ?
    "text-red-600" :
    "text-gray-900"}
        bg-gradient-to-br from-slate-100 via-gray-50 to-slate-200 shadow-md
      `
    }>
    
      <span className="leading-none font-display">{card.rank}{card.suit}</span>
      <span className="leading-none font-display text-right self-end">{card.suit}</span>
    </div>;


  const CardBack = ({ small }: {small?: boolean;}) =>
  <div
    className={`
        ${small ? "w-9 h-[3.25rem] sm:w-10 sm:h-14" : "w-[2.5rem] h-[3.5rem] sm:w-14 sm:h-[4.75rem]"}
        rounded-lg border-2 border-primary/30 select-none
        bg-gradient-to-br from-primary/20 via-primary/10 to-secondary/10
        flex items-center justify-center shadow-md
      `}>
    
      <div className="w-[70%] h-[75%] rounded border border-primary/20 bg-gradient-to-br from-primary/15 to-secondary/10 flex items-center justify-center">
        <span className="text-primary/40 text-lg font-bold">♠</span>
      </div>
    </div>;


  const EmptySlot = ({ label, onClick, accent }: {label?: string;onClick?: () => void;accent?: boolean;}) =>
  <div
    onClick={onClick}
    className={`
        w-[2.5rem] h-[3.5rem] sm:w-14 sm:h-[4.75rem] rounded-lg border-2 border-dashed flex items-center justify-center cursor-pointer select-none text-sm sm:text-lg
        ${accent ? "border-primary/40 text-primary/40" : "border-border/30 text-muted-foreground/30"}
        hover:border-primary/50 transition-colors
      `}>
    
      {label}
    </div>;


  if (!started) {
    return (
      <div className="text-center space-y-5 py-8">
        <p className="text-[11rem] leading-none animate-float">🃏</p>
        <p className="font-display text-4xl text-foreground tracking-wider">NEON SOLITAIRE</p>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto">
          Classic Klondike solitaire. Build four foundation piles from Ace to King. Stuck? Lock your score anytime — every card on a foundation counts. Duels use the same deal for both players.
        </p>
        <button
          onClick={deal}
          className="rounded-xl bg-neon-green px-8 py-3 font-display text-base text-background tracking-wider hover:opacity-90 transition-opacity shadow-lg shadow-neon-green/20">
          
          DEAL CARDS
        </button>
      </div>);

  }

  return (
    <div className="space-y-3 max-w-2xl mx-auto px-1 sm:px-0">
      {/* Top bar: stock/waste + stats + foundations */}
      <div className="flex items-start justify-between gap-1 sm:gap-2">
        {/* Stock & Waste */}
        <div className="flex gap-1 sm:gap-2 shrink-0">
          <div onClick={drawCard} className="cursor-pointer">
            {stock.length > 0 ? <CardBack /> : <EmptySlot label="⟳" accent />}
          </div>
          <div onClick={handleWasteClick} className="cursor-pointer">
            {waste.length > 0 ?
            <CardFace card={waste[waste.length - 1]} isSelected={selected?.from === "waste"} /> :

            <EmptySlot />
            }
          </div>
        </div>

        {/* Foundations with (X) buttons */}
        <div className="flex gap-1 sm:gap-1.5 shrink-0">
          {foundations.map((f, i) =>
          <div key={i} className="relative">
              <div onClick={() => handleFoundationClick(i)} className="cursor-pointer">
                {f.length > 0 ?
              <CardFace card={f[f.length - 1]} small /> :

              <div className="w-9 h-[3.25rem] sm:w-10 sm:h-14 rounded-lg border-2 border-dashed border-primary/30 flex items-center justify-center text-primary/30 text-sm sm:text-lg select-none">
                    {SUITS[i]}
                  </div>
              }
              </div>
              {/* (X) button to return top card to tableau */}
              {f.length > 0






            }
            </div>
          )}
        </div>
      </div>

      {/* Tableau */}
      <div className="flex gap-1 sm:gap-2">
        {columns.map((col, ci) =>
        <div key={ci} className="flex-1 min-w-0 relative" style={{ minHeight: "3.5rem" }}>
            {col.length === 0 ?
          <div
            onClick={() => handleEmptyColumnClick(ci)}
            className="w-full h-[3.5rem] sm:h-[4.75rem] rounded-lg border-2 border-dashed border-border/20 cursor-pointer hover:border-primary/30 transition-colors" /> :


          col.map((card, idx) => {
            const isSelected =
            selected?.from === "column" && selected.col === ci && selected.idx! <= idx;
            return (
              <div
                key={idx}
                onClick={() => {
                  if (!card.faceUp) return;
                  const now = Date.now();
                  const last = lastTapRef.current;
                  if (last && last.col === ci && last.idx === idx && now - last.time < 350) {
                    lastTapRef.current = null;
                    handleColumnDoubleClick(ci, idx);
                    return;
                  }
                  lastTapRef.current = { col: ci, idx, time: now };
                  handleColumnClick(ci, idx);
                }}
                onDoubleClick={() => card.faceUp && handleColumnDoubleClick(ci, idx)}
                className="cursor-pointer"
                style={{
                  marginTop: idx === 0 ? 0 : card.faceUp ? -42 : -52,
                  position: "relative",
                  zIndex: idx
                }}>
                
                    {card.faceUp ?
                <CardFace card={card} isSelected={isSelected} /> :

                <CardBack />
                }
                  </div>);

          })
          }
          </div>
        )}
      </div>

      {/* Auto-sort pill */}
      <AnimatePresence>
        {showAutoSort && user &&
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          className="flex justify-center">
          
            <button
            onClick={handleAutoSort}
            disabled={sortBuying || user.gems < AUTO_SORT_COST}
            className={`flex items-center gap-2 rounded-full px-5 py-2 font-display text-xs tracking-wider transition-all shadow-lg ${
            user.gems >= AUTO_SORT_COST ?
            "bg-neon-yellow/10 border border-neon-yellow/40 text-neon-yellow hover:bg-neon-yellow/20" :
            "bg-muted/30 border border-border/30 text-muted-foreground cursor-not-allowed"}`
            }>
            
              <span>🃏</span>
              <span>{sortBuying ? "SORTING..." : "SORT ALL CARDS"}</span>
              <span className="flex items-center gap-0.5">
                <Diamond className="h-3 w-3" />
                {AUTO_SORT_COST}
              </span>
            </button>
          </motion.div>
        }
      </AnimatePresence>

      {/* Prominent lock-score action */}
      {lockedScore !== null ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border-2 border-neon-green/60 bg-neon-green/10 px-4 py-3 shadow-lg shadow-neon-green/10">
          <span className="text-lg">✓</span>
          <span className="font-display text-sm tracking-wider text-neon-green">
            SCORE LOCKED — {lockedScore} PTS
          </span>
          <span className="text-xs text-muted-foreground">submitted for this duel</span>
        </div>
      ) : (
        <button
          onClick={lockScore}
          disabled={won || totalFoundationCards === 0}
          className="w-full rounded-xl bg-neon-yellow px-4 py-3.5 font-display text-sm sm:text-base font-bold text-background tracking-wider shadow-lg shadow-neon-yellow/25 hover:opacity-90 active:scale-[0.99] transition-all disabled:opacity-30 disabled:cursor-not-allowed"
        >
          {won ? "GAME COMPLETE" : `END DUEL & LOCK SCORE (${computeScore(totalFoundationCards, moves, elapsed, false)})`}
        </button>
      )}

      {/* Stats bar below board */}
      <div className="flex items-center justify-center gap-2 sm:gap-4 rounded-lg bg-muted/30 px-2 sm:px-4 py-2 whitespace-nowrap text-[10px] sm:text-xs">
        <span className="font-display tracking-wider text-primary">{moves} MOVES</span>
        <span className="text-border">•</span>
        <span className="font-display tracking-wider text-muted-foreground">{formatTime(elapsed)}</span>
        <span className="text-border">•</span>
        {dealSeed ?
        <span className="font-display tracking-wider text-neon-yellow">⚔ DUEL DEAL</span> :
        <button
          onClick={deal}
          className="font-display tracking-wider text-muted-foreground hover:text-primary transition-colors">
          NEW GAME
        </button>
        }
        <span className="text-border">•</span>
        <button
          onClick={deal}
          className="font-display tracking-wider text-muted-foreground hover:text-primary transition-colors">
          RESTART
        </button>
      </div>

      {/* Win screen */}
      <AnimatePresence>
        {won &&
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          
            <div className="text-center space-y-4 rounded-2xl gradient-card neon-border p-8">
              <p className="text-6xl">🎉</p>
              <p className="font-display text-3xl text-neon-green tracking-wider">YOU WIN!</p>
              <p className="text-sm text-muted-foreground">
                Completed in {moves} moves • {formatTime(elapsed)}
              </p>
              <button
              onClick={deal}
              className="rounded-xl bg-primary px-8 py-3 font-display text-base text-primary-foreground tracking-wider hover:bg-primary/90 transition-opacity">
              
                PLAY AGAIN
              </button>
            </div>
          </motion.div>
        }
      </AnimatePresence>
    </div>);

}