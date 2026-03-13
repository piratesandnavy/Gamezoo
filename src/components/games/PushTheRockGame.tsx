import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { playExplosionSound } from "@/lib/explosionSound";
import type { GameComponentProps } from "@/pages/GamePage";
import { playGameOver } from "@/lib/game-sounds";

// ── Map Data ──────────────────────────────────────────
const MAP_DATA = [
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,1,1,1,1,1,1,0,0,0,1,1,1,1,0,0,0,1,1,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0],
  [0,0,0,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0],
  [0,0,0,0,0,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,0],
  [0,0,0,0,0,0,1,1,1,1,1,1,1,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,1,0,0,0,0],
  [0,0,0,0,0,0,1,1,1,1,1,1,1,0,0,0,0,0,0,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0],
  [0,0,0,0,0,0,0,1,1,1,1,1,1,0,0,0,0,0,0,0,1,1,0,1,1,1,1,0,1,1,1,1,1,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,1,1,1,1,0,0,0,0,0,0,1,1,1,1,0,0,1,1,1,0,1,1,1,1,1,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,1,1,1,1,1,1,1,1,0,0,1,0,1,1,1,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,1,0,0,0,0,0,1,1,1,1,1,0,0,0,0,1,1,1,1,1,1,1,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,0,0,0,0,0,1,1,1,1,0,0,0,0,0,1,1,1,1,1,0,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,1,1,1,1,0,0,0,0,0,0,0,0,1,1,1,1,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,1,1,1,1,1,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0,0,1,1,1,1,1,1],
  [0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
];

const COLS = 40;
const ROWS = 20;

type Direction = "up" | "down" | "left" | "right";

interface GameState {
  rock_col: number;
  rock_row: number;
  last_push_time: string;
  bomb_start_time: string | null;
  idle_limit: number;
  destroyed_cells: string[];
  polluted_cells: string[];
  game_over: boolean;
  total_pushes: number;
}

const isOceanCell = (row: number, col: number) =>
  row >= 0 && row < ROWS && col >= 0 && col < COLS && MAP_DATA[row][col] === 0;
const isLandCell = (row: number, col: number) =>
  row >= 0 && row < ROWS && col >= 0 && col < COLS && MAP_DATA[row][col] === 1;
const getAllLandCells = () => {
  const cells: Array<{ row: number; col: number }> = [];
  MAP_DATA.forEach((rowData, row) => rowData.forEach((cell, col) => { if (cell === 1) cells.push({ row, col }); }));
  return cells;
};

const getRegionName = (row: number, col: number): string => {
  if (row >= 1 && row <= 2 && col >= 14 && col <= 17) return "Greenland";
  if (row >= 2 && row <= 3 && col >= 3 && col <= 5) return "Alaska";
  if (row >= 2 && row <= 4 && col >= 5 && col <= 13) return "Canada";
  if (row >= 5 && row <= 7 && col >= 6 && col <= 12) return "USA";
  if (row >= 7 && row <= 8 && col >= 7 && col <= 11) return "Mexico";
  if (row >= 8 && row <= 9 && col >= 8 && col <= 11) return "Central America";
  if (row >= 9 && row <= 10 && col >= 11 && col <= 13) return "Colombia";
  if (row >= 10 && row <= 13 && col >= 13 && col <= 16) return "Brazil";
  if (row >= 13 && row <= 16 && col >= 12 && col <= 14) return "Argentina";
  if (row >= 3 && row <= 4 && col >= 19 && col <= 20) return "United Kingdom";
  if (row >= 2 && row <= 4 && col >= 21 && col <= 22) return "Scandinavia";
  if (row >= 5 && row <= 6 && col >= 19 && col <= 20) return "Spain";
  if (row >= 5 && row <= 6 && col >= 21 && col <= 22) return "Italy";
  if (row >= 3 && row <= 5 && col >= 23 && col <= 24) return "Germany";
  if (row >= 2 && row <= 4 && col >= 25 && col <= 38) return "Russia";
  if (row >= 7 && row <= 8 && col >= 20 && col <= 24) return "Egypt";
  if (row >= 8 && row <= 10 && col >= 18 && col <= 21) return "West Africa";
  if (row >= 9 && row <= 11 && col >= 22 && col <= 25) return "East Africa";
  if (row >= 12 && row <= 14 && col >= 22 && col <= 25) return "South Africa";
  if (row >= 6 && row <= 9 && col >= 28 && col <= 30) return "India";
  if (row >= 5 && row <= 8 && col >= 30 && col <= 33) return "China";
  if (row >= 5 && row <= 6 && col === 35) return "Japan";
  if (row >= 12 && row <= 14 && col >= 33 && col <= 38) return "Australia";
  return "Ocean";
};

const formatCountdown = (seconds: number): string => {
  if (seconds >= 3600) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h}h${m.toString().padStart(2, '0')}m`;
  }
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

const IDLE_OPTIONS = [
  { label: "1h", seconds: 60 },
  { label: "4h", seconds: 240 },
  { label: "12h", seconds: 720 },
  { label: "24h", seconds: 1440 },
];

export default function PushTheRockGame({ gameId, onGameOver }: GameComponentProps) {
  const startRef = useRef(Date.now());
  const [rockPos, setRockPos] = useState({ col: 4, row: 4 });
  const [totalPushes, setTotalPushes] = useState(0);
  const [destroyedCells, setDestroyedCells] = useState<Set<string>>(new Set());
  const [pollutedCells, setPollutedCells] = useState<Set<string>>(new Set());
  const [lastPushTime, setLastPushTime] = useState(Date.now() / 1000);
  const [bombStartTime, setBombStartTime] = useState<number | null>(null);
  const [idleLimit, setIdleLimit] = useState(3600);
  const [gameOver, setGameOver] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [bombCountdown, setBombCountdown] = useState<number | undefined>(undefined);
  const [idleCountdown, setIdleCountdown] = useState<number | undefined>(undefined);
  const [explosionReport, setExplosionReport] = useState<Array<{ row: number; col: number }> | null>(null);
  const [isTsunami, setIsTsunami] = useState(false);
  const [pollutionCount, setPollutionCount] = useState(0);
  const [direction, setDirection] = useState<Direction>("right");
  const [loaded, setLoaded] = useState(false);
  const [isExploding, setIsExploding] = useState(false);
  const [screenFlash, setScreenFlash] = useState(false);
  const [freshlyDestroyed, setFreshlyDestroyed] = useState<Set<string>>(new Set());
  const [blastOrigin, setBlastOrigin] = useState<{ col: number; row: number } | undefined>(undefined);
  const [started, setStarted] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const savedRef = useRef(false);

  const isBomb = bombStartTime !== null;

  const updateDb = useCallback(async (updates: Record<string, unknown>) => {
    await supabase.from("game_state" as any).update({ ...updates, updated_at: new Date().toISOString() } as any).eq("id", 1);
  }, []);

  const resetWorld = useCallback(async () => {
    const allLand = getAllLandCells();
    const spawn = allLand[Math.floor(Math.random() * allLand.length)];
    await supabase.from("game_state" as any).update({
      rock_col: spawn.col,
      rock_row: spawn.row,
      last_push_time: new Date().toISOString(),
      bomb_start_time: null,
      destroyed_cells: [],
      polluted_cells: [],
      game_over: false,
      total_pushes: 0,
      idle_limit: 3600,
      updated_at: new Date().toISOString(),
    } as any).eq("id", 1);
    window.location.reload();
  }, []);

  const applyDbState = useCallback((data: GameState) => {
    setRockPos({ col: data.rock_col, row: data.rock_row });
    setTotalPushes(data.total_pushes);
    setDestroyedCells(new Set(data.destroyed_cells));
    setPollutedCells(new Set(data.polluted_cells));
    setLastPushTime(new Date(data.last_push_time).getTime() / 1000);
    setBombStartTime(data.bomb_start_time ? new Date(data.bomb_start_time).getTime() / 1000 : null);
    setIdleLimit(data.idle_limit);
    setGameOver(data.game_over);
  }, []);

  // Load initial state
  useEffect(() => {
    if (!started) return;
    const fetchState = async () => {
      const { data } = await (supabase as any).from("game_state").select("*").eq("id", 1).single();
      if (data) applyDbState(data as unknown as GameState);
      setLoaded(true);
    };
    fetchState();
  }, [started, applyDbState]);

  // Realtime subscription
  useEffect(() => {
    if (!started) return;
    const channel = supabase.channel("game_state_changes").on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "game_state", filter: "id=eq.1" },
      (payload) => applyDbState(payload.new as unknown as GameState)
    ).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [started, applyDbState]);

  // Idle/bomb timer
  useEffect(() => {
    if (!loaded || gameOver || explosionReport || !started) return;
    const interval = setInterval(() => {
      const now = Date.now() / 1000;
      const idleSeconds = now - lastPushTime;
      if (!bombStartTime) {
        setIdleCountdown(idleSeconds >= 10 ? Math.max(0, idleLimit - idleSeconds) : undefined);
      } else {
        setIdleCountdown(undefined);
      }
      if (!bombStartTime && idleSeconds >= idleLimit) {
        const bombTime = now;
        setBombStartTime(bombTime);
        updateDb({ bomb_start_time: new Date(bombTime * 1000).toISOString() });
      }
      if (bombStartTime) {
        const bombAge = now - bombStartTime;
        setBombCountdown(Math.max(0, idleLimit - bombAge));
        if (bombAge >= idleLimit) { clearInterval(interval); triggerExplosion(); }
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [lastPushTime, bombStartTime, gameOver, explosionReport, rockPos, idleLimit, loaded, started]);

  const triggerExplosion = useCallback(() => {
    const inOcean = isOceanCell(rockPos.row, rockPos.col);
    const newDestroyed = new Set(destroyedCells);
    let coastalHits: Array<{ row: number; col: number }> = [];
    const newPolluted = new Set(pollutedCells);
    let newPollutionCount = 0;
    const newFreshCells = new Set<string>();

    if (inOcean) {
      for (let dr = -3; dr <= 3; dr++) for (let dc = -3; dc <= 3; dc++) {
        const r = rockPos.row + dr, c = rockPos.col + dc;
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS || !isLandCell(r, c)) continue;
        const key = `${r},${c}`;
        if (newDestroyed.has(key)) continue;
        const isCoastal = [[-1,0],[1,0],[0,-1],[0,1]].some(([ddr, ddc]) => isOceanCell(r + ddr, c + ddc));
        if (isCoastal) { newDestroyed.add(key); newFreshCells.add(key); coastalHits.push({ row: r, col: c }); }
      }
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        const r = rockPos.row + dr, c = rockPos.col + dc;
        if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
        const key = `${r},${c}`;
        if (isOceanCell(r, c) && !newPolluted.has(key)) { newPolluted.add(key); newPollutionCount++; }
      }
    } else {
      [{ row: rockPos.row, col: rockPos.col }, { row: rockPos.row - 1, col: rockPos.col }, { row: rockPos.row + 1, col: rockPos.col }, { row: rockPos.row, col: rockPos.col - 1 }, { row: rockPos.row, col: rockPos.col + 1 }]
        .filter(c => c.row >= 0 && c.row < ROWS && c.col >= 0 && c.col < COLS)
        .forEach(c => { const key = `${c.row},${c.col}`; if (!newDestroyed.has(key)) { newDestroyed.add(key); newFreshCells.add(key); coastalHits.push(c); } });
    }

    playExplosionSound();
    setScreenFlash(true);
    setIsExploding(true);
    setBlastOrigin({ col: rockPos.col, row: rockPos.row });
    setIsShaking(true);
    setBombStartTime(null);
    setBombCountdown(undefined);

    setTimeout(() => { setScreenFlash(false); setFreshlyDestroyed(newFreshCells); setDestroyedCells(newDestroyed); setPollutedCells(newPolluted); setPollutionCount(newPollutionCount); }, 300);
    setTimeout(() => setIsShaking(false), 800);
    setTimeout(() => {
      setIsExploding(false); setFreshlyDestroyed(new Set()); setBlastOrigin(undefined);
      setIsTsunami(inOcean);
      if (inOcean) {
        setExplosionReport(coastalHits.length > 0 ? coastalHits : [{ row: rockPos.row, col: rockPos.col }]);
      } else {
        setPollutionCount(0);
        setExplosionReport(coastalHits);
      }
      const allLand = getAllLandCells();
      if (allLand.every(c => newDestroyed.has(`${c.row},${c.col}`))) playGameOver(); setGameOver(true);
    }, 1200);

    updateDb({ destroyed_cells: Array.from(newDestroyed), polluted_cells: Array.from(newPolluted), bomb_start_time: null, game_over: false });
  }, [destroyedCells, pollutedCells, rockPos, updateDb]);

  const handlePush = useCallback(() => {
    if (gameOver || !loaded) return;
    setIsPushing(true);
    setTimeout(() => setIsPushing(false), 300);

    const delta = { up: { row: -1, col: 0 }, down: { row: 1, col: 0 }, left: { row: 0, col: -1 }, right: { row: 0, col: 1 } }[direction];
    const wrappedRow = ((rockPos.row + delta.row) % ROWS + ROWS) % ROWS;
    const wrappedCol = ((rockPos.col + delta.col) % COLS + COLS) % COLS;

    if (pollutedCells.has(`${wrappedRow},${wrappedCol}`)) {
      setIsShaking(true); setTimeout(() => setIsShaking(false), 150); return;
    }

    const newPushes = totalPushes + 1;
    const now = new Date();
    setRockPos({ row: wrappedRow, col: wrappedCol });
    setTotalPushes(newPushes);
    setLastPushTime(now.getTime() / 1000);
    setBombStartTime(null); setBombCountdown(undefined);
    setIsShaking(true); setTimeout(() => setIsShaking(false), 150);

    // Save score every push
    if (!savedRef.current) {
      savedRef.current = true;
      onGameOver(newPushes, Math.round((Date.now() - startRef.current) / 1000));
      setTimeout(() => { savedRef.current = false; }, 5000);
    }

    updateDb({ rock_col: wrappedCol, rock_row: wrappedRow, total_pushes: newPushes, last_push_time: now.toISOString(), bomb_start_time: null });
    (supabase as any).from("push_log").insert({ direction, from_col: rockPos.col, from_row: rockPos.row, to_col: wrappedCol, to_row: wrappedRow });
  }, [gameOver, loaded, direction, rockPos, pollutedCells, totalPushes, updateDb, onGameOver]);

  const handleDismissReport = useCallback(() => {
    setExplosionReport(null);
    if (gameOver) return;
    const allLand = getAllLandCells();
    const surviving = allLand.filter(c => !destroyedCells.has(`${c.row},${c.col}`));
    if (surviving.length > 0) {
      const newPos = surviving[Math.floor(Math.random() * surviving.length)];
      setRockPos(newPos);
      const now = new Date();
      setLastPushTime(now.getTime() / 1000);
      updateDb({ rock_col: newPos.col, rock_row: newPos.row, last_push_time: now.toISOString() });
    }
  }, [gameOver, destroyedCells, updateDb]);

  const countriesHit = useMemo(() => {
    if (!explosionReport) return [];
    const countries = new Map<string, number>();
    explosionReport.forEach(({ row, col }) => {
      const country = getRegionName(row, col);
      countries.set(country, (countries.get(country) || 0) + 1);
    });
    return Array.from(countries.entries()).sort((a, b) => b[1] - a[1]);
  }, [explosionReport]);

  // ── Start Screen ──
  if (!started) return (
    <div className="text-center space-y-4 py-8">
      <p className="text-[11rem] leading-none animate-float">🪨</p>
      <p className="font-display text-4xl text-foreground">PUSH THE ROCK</p>
      <p className="text-sm text-muted-foreground max-w-xs mx-auto">Everyone pushes the same rock across the world map. Together we move mountains!</p>
      <button onClick={() => setStarted(true)} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">🪨 PUSH!</button>
    </div>
  );

  if (!loaded) return (
    <div className="flex items-center justify-center py-16">
      <p className="font-display text-sm text-muted-foreground animate-pulse">Loading shared state...</p>
    </div>
  );

  // ── Explosion Report Overlay ──
  if (explosionReport) return (
    <div className="space-y-4 text-center py-4">
      <p className="font-display text-xl text-destructive">{isTsunami ? "🌊 TSUNAMI!" : "💥 EXPLOSION!"}</p>
      <p className="text-sm text-muted-foreground">{isTsunami ? "Bomb detonated in the ocean! Tsunami hit the coast!" : "Rock sat idle too long and detonated!"}</p>
      <div className="rounded-lg border border-border p-3 text-left max-h-32 overflow-y-auto mx-auto max-w-xs">
        <p className="font-display text-[10px] text-muted-foreground mb-1">{isTsunami ? "COASTS HIT:" : "REGIONS HIT:"}</p>
        {countriesHit.map(([country, count]) => (
          <div key={country} className="flex justify-between text-xs"><span className="text-foreground">{country}</span><span className="text-destructive">{count} cell{count > 1 ? "s" : ""}</span></div>
        ))}
      </div>
      {isTsunami && pollutionCount > 0 && <p className="text-xs text-accent">☠️ {pollutionCount} ocean cells polluted</p>}
      <button onClick={resetWorld} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">NEW WORLD</button>
    </div>
  );

  // ── Game Over ──
  if (gameOver) return (
    <div className="text-center space-y-4 py-8">
      <p className="font-display text-2xl text-destructive animate-pulse">☢️ WORLD DESTROYED ☢️</p>
      <p className="text-sm text-muted-foreground">The rock has obliterated the entire map.</p>
      <button onClick={resetWorld} className="rounded-lg bg-primary px-6 py-2 font-display text-sm text-primary-foreground tracking-wider hover:bg-primary/90">START OVER</button>
    </div>
  );

  return (
    <div className="space-y-3">
      {screenFlash && <div className="fixed inset-0 z-50 pointer-events-none" style={{ animation: "explosion-flash 0.6s ease-out forwards" }} />}

      {/* Stats bar */}
      <div className="flex items-center justify-between rounded-lg bg-muted/50 border border-border px-3 py-1.5 text-xs md:text-sm">
        <span>🪨 {getRegionName(rockPos.row, rockPos.col)}</span>
        <span className="font-display text-primary">{totalPushes.toLocaleString()} pushes</span>
        {destroyedCells.size > 0 && <span className="text-destructive">{destroyedCells.size} destroyed</span>}
      </div>

      {/* Bomb warning */}
      {isBomb && (
        <div className="rounded-lg bg-destructive/20 border border-destructive px-3 py-1.5 text-center animate-pulse">
          <p className="font-display text-[10px] md:text-sm text-destructive">⚠️ BOMB! PUSH TO DEFUSE! {bombCountdown !== undefined && formatCountdown(bombCountdown)}</p>
        </div>
      )}

      {/* Map */}
      <div className={`relative ${isShaking ? "animate-shake" : ""}`} style={{ maxWidth: 1200, margin: "0 auto" }}>
        <div className="grid gap-0 border border-border rounded-lg overflow-hidden" style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, aspectRatio: "2/1" }}>
          {MAP_DATA.flat().map((cell, i) => {
            const row = Math.floor(i / COLS), col = i % COLS;
            const key = `${row},${col}`;
            const isDestroyed = destroyedCells.has(key);
            const isPolluted = pollutedCells.has(key);
            const isFresh = freshlyDestroyed.has(key);
            return (
              <div key={i} className={isFresh ? "" : ""} style={{
                aspectRatio: "1/1",
                background: isFresh ? "hsl(0 100% 60%)" : isDestroyed ? "hsl(0 0% 8%)" : isPolluted ? "hsl(280 40% 20%)" : cell === 1 ? "hsl(120 25% 35%)" : "hsl(210 60% 30%)",
                animation: isFresh ? "cell-destroy 1s ease-out forwards" : undefined,
              }} />
            );
          })}
        </div>

        {/* Rock indicator */}
        {!isExploding && (
          <div className={`absolute w-2.5 h-2.5 md:w-4 md:h-4 rounded-sm border transition-all duration-300 ${isBomb ? "bg-destructive border-destructive animate-pulse" : "border-primary"}`}
            style={{
              left: `${(rockPos.col / COLS) * 100}%`, top: `${(rockPos.row / ROWS) * 100}%`, transform: "translate(-50%, -50%)",
              background: isBomb ? undefined : "hsl(30 40% 45%)",
              boxShadow: isBomb ? "0 0 12px hsl(0 84% 60% / 0.8)" : "0 0 8px hsl(35 100% 60% / 0.5)",
            }}
          />
        )}

        {/* Idle countdown */}
        {!isExploding && !isBomb && idleCountdown !== undefined && idleCountdown > 0 && (
          <div className="absolute text-[7px] font-display text-accent whitespace-nowrap pointer-events-none" style={{ left: `${(rockPos.col / COLS) * 100}%`, top: `${(rockPos.row / ROWS) * 100 + 6}%`, transform: "translateX(-50%)" }}>
            {formatCountdown(idleCountdown)}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4">
        {/* Direction picker */}
        <div className="grid grid-cols-3 grid-rows-3 w-20 h-20 md:w-28 md:h-28 gap-0.5">
          <div />
          <button onClick={() => setDirection("up")} className={`flex items-center justify-center rounded-sm border-2 transition-all ${direction === "up" ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-muted-foreground border-border hover:bg-accent"}`}><ArrowUp className="w-3.5 h-3.5 md:w-5 md:h-5" /></button>
          <div />
          <button onClick={() => setDirection("left")} className={`flex items-center justify-center rounded-sm border-2 transition-all ${direction === "left" ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-muted-foreground border-border hover:bg-accent"}`}><ArrowLeft className="w-3.5 h-3.5 md:w-5 md:h-5" /></button>
          <div className="flex items-center justify-center"><span className="text-xs md:text-base">🪨</span></div>
          <button onClick={() => setDirection("right")} className={`flex items-center justify-center rounded-sm border-2 transition-all ${direction === "right" ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-muted-foreground border-border hover:bg-accent"}`}><ArrowRight className="w-3.5 h-3.5 md:w-5 md:h-5" /></button>
          <div />
          <button onClick={() => setDirection("down")} className={`flex items-center justify-center rounded-sm border-2 transition-all ${direction === "down" ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-muted-foreground border-border hover:bg-accent"}`}><ArrowDown className="w-3.5 h-3.5 md:w-5 md:h-5" /></button>
          <div />
        </div>

        {/* Push button */}
        <button onClick={handlePush} className={`px-8 py-4 md:px-12 md:py-6 font-display text-sm md:text-base bg-primary text-primary-foreground rounded-lg border-b-4 border-primary/70 transition-all hover:brightness-110 active:border-b-2 active:translate-y-0.5 ${isPushing ? "border-b-2 translate-y-0.5" : ""}`}>
          🪨 PUSH
        </button>
      </div>

      {/* Idle timer selector */}
      <div className="rounded-lg bg-muted/30 border border-border p-2 text-center space-y-1 max-w-xs md:max-w-md mx-auto">
        <p className="font-display text-[9px] md:text-xs text-destructive">⚠️ BOMB RULE</p>
        <p className="text-[10px] md:text-sm text-muted-foreground">If idle too long, the rock becomes a bomb!</p>
        <div className="flex items-center justify-center gap-1">
          <span className="text-[10px] text-muted-foreground">limit:</span>
          {IDLE_OPTIONS.map(opt => (
            <button key={opt.seconds} onClick={() => { setIdleLimit(opt.seconds); updateDb({ idle_limit: opt.seconds }); }}
              className={`px-1.5 py-0.5 font-display text-[9px] rounded-sm border transition-all ${idleLimit === opt.seconds ? "bg-destructive text-destructive-foreground border-destructive" : "bg-muted text-muted-foreground border-border hover:bg-accent"}`}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
