import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";

// Web Audio API synthesized sound effects
const getCtx = () => new (window.AudioContext || (window as any).webkitAudioContext)();

const playCardPlace = () => {
  try {
    const ctx = getCtx(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.type = "sine";
    o.frequency.setValueAtTime(600, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.08);
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    o.start(); o.stop(ctx.currentTime + 0.1);
  } catch {}
};

const playCardFlip = () => {
  try {
    const ctx = getCtx(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.type = "triangle";
    o.frequency.setValueAtTime(800, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.05);
    g.gain.setValueAtTime(0.1, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    o.start(); o.stop(ctx.currentTime + 0.06);
  } catch {}
};

const playFoundation = () => {
  try {
    const ctx = getCtx();
    [0, 0.08].forEach((delay, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination); o.type = "sine";
      o.frequency.setValueAtTime(i === 0 ? 523 : 784, ctx.currentTime + delay);
      g.gain.setValueAtTime(0.15, ctx.currentTime + delay);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.12);
      o.start(ctx.currentTime + delay); o.stop(ctx.currentTime + delay + 0.12);
    });
  } catch {}
};

const playInvalid = () => {
  try {
    const ctx = getCtx(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.type = "square";
    o.frequency.setValueAtTime(200, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.1);
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    o.start(); o.stop(ctx.currentTime + 0.12);
  } catch {}
};

const playWin = () => {
  try {
    const ctx = getCtx();
    [523, 659, 784, 1047].forEach((freq, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination); o.type = "sine";
      const t = ctx.currentTime + i * 0.15;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.start(t); o.stop(t + 0.3);
    });
  } catch {}
};

const playShuffle = () => {
  try {
    const ctx = getCtx();
    for (let i = 0; i < 5; i++) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination); o.type = "triangle";
      const t = ctx.currentTime + i * 0.04;
      o.frequency.setValueAtTime(300 + Math.random() * 400, t);
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      o.start(t); o.stop(t + 0.05);
    }
  } catch {}
};

const SUITS = ["♠", "♥", "♦", "♣"] as const;
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
type Card = { suit: string; rank: string; red: boolean; faceUp: boolean };

function createDeck(): Card[] {
  const deck: Card[] = [];
  SUITS.forEach((s) =>
    RANKS.forEach((r) =>
      deck.push({ suit: s, rank: r, red: s === "♥" || s === "♦", faceUp: false })
    )
  );
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function rankVal(r: string): number {
  return RANKS.indexOf(r);
}

const SUIT_FOUNDATION_MAP: Record<string, number> = { "♠": 0, "♥": 1, "♦": 2, "♣": 3 };

export default function SolitaireGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const savedRef = useRef(false);
  const [started, setStarted] = useState(false);
  const [columns, setColumns] = useState<Card[][]>([]);
  const [stock, setStock] = useState<Card[]>([]);
  const [waste, setWaste] = useState<Card[]>([]);
  const [foundations, setFoundations] = useState<Card[][]>([[], [], [], []]);
  const [selected, setSelected] = useState<{ from: string; col?: number; idx?: number } | null>(null);
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  // Timer
  useEffect(() => {
    if (!started) return;
    const interval = setInterval(() => setElapsed(Math.round((Date.now() - startRef.current) / 1000)), 1000);
    return () => clearInterval(interval);
  }, [started]);

  const deal = useCallback(() => {
    const deck = createDeck();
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
      if (selected.from === "waste") cards = [waste[waste.length - 1]];
      else if (selected.from === "column") cards = columns[selected.col!].slice(selected.idx!);

      if (cards.length > 0) {
        const target = col.length > 0 ? col[col.length - 1] : undefined;
        if (canStack(cards[0], target, false)) {
          const newCols = columns.map((c) => [...c]);
          newCols[colIdx].push(...cards);
          if (selected.from === "waste") setWaste(waste.slice(0, -1));
          else if (selected.from === "column") {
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
      // Double-tap: try auto-foundation
      autoFoundation(waste[waste.length - 1], "waste");
      return;
    }
    setSelected({ from: "waste" });
  };

  const handleFoundationClick = (fIdx: number) => {
    if (!selected) return;
    let card: Card | undefined;
    if (selected.from === "waste") card = waste[waste.length - 1];
    else if (selected.from === "column") {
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
      if (selected.from === "waste") setWaste(waste.slice(0, -1));
      else {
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

  const handleEmptyColumnClick = (colIdx: number) => {
    if (!selected) return;
    handleColumnClick(colIdx, 0);
  };

  const won = foundations.every((f) => f.length === 13);
  useEffect(() => {
    if (won && !savedRef.current) {
      savedRef.current = true;
      playWin();
      onGameOver(Math.max(100, 1000 - moves * 2), Math.round((Date.now() - startRef.current) / 1000));
    }
  }, [won, moves, onGameOver]);

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  // Card component
  const CardFace = ({ card, isSelected, small }: { card: Card; isSelected?: boolean; small?: boolean }) => (
    <div
      className={`
        ${small ? "w-10 h-14 text-sm" : "w-12 h-[4.25rem] sm:w-14 sm:h-[4.75rem] text-base sm:text-lg"}
        rounded-lg border-2 font-bold flex flex-col justify-between p-1 select-none transition-all duration-150
        ${isSelected
          ? "border-neon-yellow shadow-[0_0_12px_hsl(var(--neon-yellow)/0.5)] scale-105 z-10"
          : "border-border/40 hover:border-primary/60"
        }
        ${card.red
          ? "text-red-600"
          : "text-gray-900"
        }
        bg-gradient-to-br from-slate-100 via-gray-50 to-slate-200 shadow-md
      `}
    >
      <span className="leading-none font-display">{card.rank}{card.suit}</span>
      <span className="leading-none font-display text-right self-end">{card.suit}</span>
    </div>
  );

  const CardBack = ({ small }: { small?: boolean }) => (
    <div
      className={`
        ${small ? "w-10 h-14" : "w-12 h-[4.25rem] sm:w-14 sm:h-[4.75rem]"}
        rounded-lg border-2 border-primary/30 select-none
        bg-gradient-to-br from-primary/20 via-primary/10 to-secondary/10
        flex items-center justify-center shadow-md
      `}
    >
      <div className="w-[70%] h-[75%] rounded border border-primary/20 bg-gradient-to-br from-primary/15 to-secondary/10 flex items-center justify-center">
        <span className="text-primary/40 text-lg font-bold">♠</span>
      </div>
    </div>
  );

  const EmptySlot = ({ label, onClick, accent }: { label?: string; onClick?: () => void; accent?: boolean }) => (
    <div
      onClick={onClick}
      className={`
        w-12 h-[4.25rem] sm:w-14 sm:h-[4.75rem] rounded-lg border-2 border-dashed flex items-center justify-center cursor-pointer select-none text-lg
        ${accent ? "border-primary/40 text-primary/40" : "border-border/30 text-muted-foreground/30"}
        hover:border-primary/50 transition-colors
      `}
    >
      {label}
    </div>
  );

  if (!started) {
    return (
      <div className="text-center space-y-5 py-8">
        <p className="text-[11rem] leading-none animate-float">🃏</p>
        <p className="font-display text-4xl text-foreground tracking-wider">NEON SOLITAIRE</p>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto">
          Classic Klondike solitaire. Build four foundation piles from Ace to King. Earn points and gems!
        </p>
        <button
          onClick={deal}
          className="rounded-xl bg-neon-green px-8 py-3 font-display text-base text-background tracking-wider hover:opacity-90 transition-opacity shadow-lg shadow-neon-green/20"
        >
          DEAL CARDS
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3 max-w-2xl mx-auto">
      {/* Top bar: stock/waste + stats + foundations */}
      <div className="flex items-start justify-between gap-1 sm:gap-2">
        {/* Stock & Waste */}
        <div className="flex gap-1 sm:gap-2 shrink-0">
          <div onClick={drawCard} className="cursor-pointer">
            {stock.length > 0 ? <CardBack /> : <EmptySlot label="⟳" accent />}
          </div>
          <div onClick={handleWasteClick} className="cursor-pointer">
            {waste.length > 0 ? (
              <CardFace card={waste[waste.length - 1]} isSelected={selected?.from === "waste"} />
            ) : (
              <EmptySlot />
            )}
          </div>
        </div>

        {/* Foundations */}
        <div className="flex gap-1 sm:gap-1.5 shrink-0">
          {foundations.map((f, i) => (
            <div key={i} onClick={() => handleFoundationClick(i)} className="cursor-pointer">
              {f.length > 0 ? (
                <CardFace card={f[f.length - 1]} small />
              ) : (
                <div className="w-10 h-14 rounded-lg border-2 border-dashed border-primary/30 flex items-center justify-center text-primary/30 text-lg select-none">
                  {SUITS[i]}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Tableau */}
      <div className="flex gap-1.5 sm:gap-2">
        {columns.map((col, ci) => (
          <div key={ci} className="flex-1 min-w-0 relative" style={{ minHeight: "4.75rem" }}>
            {col.length === 0 ? (
              <div
                onClick={() => handleEmptyColumnClick(ci)}
                className="w-full h-[4.25rem] sm:h-[4.75rem] rounded-lg border-2 border-dashed border-border/20 cursor-pointer hover:border-primary/30 transition-colors"
              />
            ) : (
              col.map((card, idx) => {
                const isSelected =
                  selected?.from === "column" && selected.col === ci && selected.idx! <= idx;
                return (
                  <div
                    key={idx}
                    onClick={() => card.faceUp && handleColumnClick(ci, idx)}
                    onDoubleClick={() => card.faceUp && handleColumnDoubleClick(ci, idx)}
                    className="cursor-pointer"
                    style={{
                      marginTop: idx === 0 ? 0 : card.faceUp ? -42 : -52,
                      position: "relative",
                      zIndex: idx,
                    }}
                  >
                    {card.faceUp ? (
                      <CardFace card={card} isSelected={isSelected} />
                    ) : (
                      <CardBack />
                    )}
                  </div>
                );
              })
            )}
          </div>
        ))}
      </div>

      {/* Stats bar below board */}
      <div className="flex items-center justify-center gap-2 sm:gap-4 rounded-lg bg-muted/30 px-2 sm:px-4 py-2 whitespace-nowrap text-[10px] sm:text-xs">
        <span className="font-display tracking-wider text-primary">{moves} MOVES</span>
        <span className="text-border">•</span>
        <span className="font-display tracking-wider text-muted-foreground">{formatTime(elapsed)}</span>
        <span className="text-border">•</span>
        <button
          onClick={deal}
          className="font-display tracking-wider text-muted-foreground hover:text-primary transition-colors"
        >
          NEW GAME
        </button>
      </div>

      {/* Win screen */}
      <AnimatePresence>
        {won && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm"
          >
            <div className="text-center space-y-4 rounded-2xl gradient-card neon-border p-8">
              <p className="text-6xl">🎉</p>
              <p className="font-display text-3xl text-neon-green tracking-wider">YOU WIN!</p>
              <p className="text-sm text-muted-foreground">
                Completed in {moves} moves • {formatTime(elapsed)}
              </p>
              <button
                onClick={deal}
                className="rounded-xl bg-primary px-8 py-3 font-display text-base text-primary-foreground tracking-wider hover:bg-primary/90 transition-opacity"
              >
                PLAY AGAIN
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
