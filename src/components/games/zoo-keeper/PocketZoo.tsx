import { useState, useEffect, useRef, useCallback } from "react";
import { AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { tickAnimal, applyCare, makeAnimal, type ZooAnimalRuntime } from "@/lib/zoo-keeper/animal-ai";
import { ZOO_ANIMAL_POOL, ZOO_EVENTS, ZOO_SKINS, type NeedKey, type ZooEventId, type ZooSkinId } from "@/lib/zoo-keeper/zoo-config";
import { playUIClick, playMatch, playScore } from "@/lib/game-sounds";
import ZooSkin from "./ZooSkin";
import ZooAnimal from "./ZooAnimal";
import ZooEvents from "./ZooEvents";
import RadialActionMenu from "./RadialActionMenu";
import TakeHomeDialog from "./TakeHomeDialog";
import ExhibitPlaque from "./ExhibitPlaque";
import type { ExhibitInfo } from "@/lib/zoo-keeper/animal-ai";

interface Props {
  /** Current Joy score state owned by parent (so back-press can ship it). */
  joy: number;
  setJoy: React.Dispatch<React.SetStateAction<number>>;
  /** Pro/Ultra unlocks more events + visiting Pro animals. */
  isPro: boolean;
  isUltra: boolean;
  /** Active skin (default if unset). */
  skinId?: ZooSkinId;
}

const SPAWN_INTERVAL_MS = 10_000; // try to keep ~5 animals
const TARGET_ANIMALS = 5;
const MAX_ANIMALS = 7;
const TICK_HZ = 30; // RAF capped, but logical ticks at ~30fps
const EVENT_MIN_MS = 30_000;
const EVENT_MAX_MS = 90_000;
const EVENT_DURATION_MS = 12_000;

const DAY_CYCLE_MS = 5 * 60 * 1000;
const PATH_BOTTOM_PCT = 0.78; // animal feet sit on path

function rollAnimal(isPro: boolean, isUltra: boolean): ZooAnimalRuntime {
  const pool = ZOO_ANIMAL_POOL.filter(s => {
    if (s.tier === "ultra") return isUltra;
    if (s.tier === "pro") return isPro || isUltra || Math.random() < 0.15; // visiting!
    return true;
  });
  const def = pool[Math.floor(Math.random() * pool.length)];
  return makeAnimal(
    `a-${Math.random().toString(36).slice(2, 9)}`,
    def.id,
    def.emoji,
    def.rarity,
    def.tier,
    def.speed,
  );
}

function pickEvent(isPro: boolean): { id: ZooEventId; emoji: string; label: string } {
  const pool = ZOO_EVENTS.filter(e => isPro || !e.proOnly);
  const total = pool.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * total;
  for (const e of pool) {
    r -= e.weight;
    if (r <= 0) return { id: e.id, emoji: e.emoji, label: e.label };
  }
  return pool[0];
}

interface ExhibitRow {
  id: string; owner_id: string; owner_name: string; name: string; species: string; emoji: string;
  rarity: string; stage: string; duel_rating: number; current_streak: number;
}

function makeExhibitAnimal(row: ExhibitRow, myId?: string): ZooAnimalRuntime {
  const a = makeAnimal(`ex-${row.id}-${Math.random().toString(36).slice(2, 6)}`, row.species, row.emoji, row.rarity, "free", 0.9);
  const exhibit: ExhibitInfo = {
    petId: row.id, ownerId: row.owner_id, ownerName: row.owner_name, name: row.name, species: row.species,
    stage: row.stage, duelRating: row.duel_rating, streak: row.current_streak, isMine: row.owner_id === myId,
  };
  return { ...a, exhibit, need: null };
}

export default function PocketZoo({ joy, setJoy, isPro, isUltra, skinId = "default" }: Props) {
  const { user } = useAuth();
  const sceneRef = useRef<HTMLDivElement>(null);

  const animalsRef = useRef<ZooAnimalRuntime[]>([]);
  const [, forceRender] = useState(0);
  const tickFrame = useRef<number | null>(null);
  const lastTickRef = useRef<number>(performance.now());
  const startTimeRef = useRef<number>(performance.now());

  // Selection / radial menu
  const [selected, setSelected] = useState<{ a: ZooAnimalRuntime; x: number; y: number } | null>(null);

  // Take-home flow
  const [takeHomeTarget, setTakeHomeTarget] = useState<ZooAnimalRuntime | null>(null);
  const takeHomesTodayRef = useRef<number>(loadTakeHomeCount());

  // Active world event
  const [event, setEvent] = useState<{ id: ZooEventId; emoji: string; label: string } | null>(null);
  const eventEndsAtRef = useRef<number>(0);
  const nextEventAtRef = useRef<number>(performance.now() + EVENT_MIN_MS);

  // Day/night cycle
  const cyclePhaseRef = useRef<number>(0);

  // Real players' pets on loan to the zoo
  const exhibitsRef = useRef<ExhibitRow[]>([]);
  const [plaque, setPlaque] = useState<ZooAnimalRuntime | null>(null);
  useEffect(() => {
    if (!user?.id) return;
    supabase.rpc("get_exhibit_pets", { _limit: 6 }).then(({ data }) => {
      const rows = (data ?? []) as ExhibitRow[];
      exhibitsRef.current = rows;
      const first = rows.slice(0, 3).map(r => makeExhibitAnimal(r, user.id));
      if (first.length) {
        animalsRef.current = [...first, ...animalsRef.current.slice(0, Math.max(2, TARGET_ANIMALS - first.length))];
        forceRender(n => n + 1);
      }
    });
  }, [user?.id]);

  // Initial population
  useEffect(() => {
    animalsRef.current = Array.from({ length: TARGET_ANIMALS }, () => rollAnimal(isPro, isUltra));
    forceRender(n => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // RAF loop
  useEffect(() => {
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(100, now - lastTickRef.current);
      lastTickRef.current = now;

      // Day/night
      const elapsed = (now - startTimeRef.current) % DAY_CYCLE_MS;
      cyclePhaseRef.current = elapsed / DAY_CYCLE_MS;

      // Tick animals
      const next = animalsRef.current.map(a => tickAnimal(a, dt));
      // Despawn animals that walked off-screen (leaving past x=1.04).
      const filtered = next.filter(a => a.x <= 1.05);
      animalsRef.current = filtered;

      // Joy: +1 per second when ≥3 content (no need bubble) animals onscreen.
      const content = filtered.filter(a => !a.need && a.state !== "leaving").length;
      if (content >= 3) {
        setJoy(j => j + dt / 1000);
      }

      // Event scheduling
      if (event && now >= eventEndsAtRef.current) {
        setEvent(null);
        nextEventAtRef.current = now + EVENT_MIN_MS + Math.random() * (EVENT_MAX_MS - EVENT_MIN_MS);
      } else if (!event && now >= nextEventAtRef.current) {
        const e = pickEvent(isPro);
        setEvent(e);
        eventEndsAtRef.current = now + EVENT_DURATION_MS;
      }

      forceRender(n => (n + 1) % 1_000_000);
      tickFrame.current = requestAnimationFrame(tick);
    };
    tickFrame.current = requestAnimationFrame(tick);
    return () => {
      if (tickFrame.current) cancelAnimationFrame(tickFrame.current);
    };
  }, [event, isPro, setJoy]);

  // Spawn ticker
  useEffect(() => {
    const id = window.setInterval(() => {
      const list = animalsRef.current;
      if (list.length < TARGET_ANIMALS) {
        const onScreen = new Set(list.map(a => a.exhibit?.petId).filter(Boolean));
        const waiting = exhibitsRef.current.filter(r => !onScreen.has(r.id));
        const next = waiting.length && Math.random() < 0.5
          ? makeExhibitAnimal(waiting[Math.floor(Math.random() * waiting.length)], user?.id)
          : rollAnimal(isPro, isUltra);
        animalsRef.current = [...list, next];
        forceRender(n => n + 1);
      }
    }, SPAWN_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [isPro, isUltra, user?.id]);

  // Tap an animal → open radial menu
  const handleTap = useCallback((a: ZooAnimalRuntime, sx: number, sy: number) => {
    playUIClick();
    if (a.exhibit) { setPlaque(a); return; }
    setSelected({ a, x: sx, y: sy });
  }, []);

  const handleAction = useCallback(async (action: NeedKey | "special" | "take_home") => {
    const sel = selected;
    if (!sel) return;
    setSelected(null);

    if (action === "take_home") {
      setTakeHomeTarget(sel.a);
      return;
    }

    if (action === "special") {
      // Just a sparkle bonus
      setJoy(j => j + 5);
      playMatch();
      toast.success("✨ Pure zoo magic! +5 Joy");
      return;
    }

    // Care action — apply, +1 joy, +bonus if it matched the need.
    const matched = sel.a.need === action;
    animalsRef.current = animalsRef.current.map(a =>
      a.id === sel.a.id ? applyCare(a, action) : a,
    );
    setJoy(j => j + (matched ? 3 : 1));
    if (matched) {
      playScore();
      toast.success("Need met! +3 Joy");
    } else {
      playUIClick();
    }
    forceRender(n => n + 1);
  }, [selected, setJoy]);

  // Take-home confirmation handler
  const handleTakeHome = useCallback(async (a: ZooAnimalRuntime): Promise<{ ok: boolean; error?: string }> => {
    if (!user) return { ok: false, error: "Sign in to take a pet home" };

    const dailyCap = isUltra ? Infinity : isPro ? 3 : 1;
    if (takeHomesTodayRef.current >= dailyCap) {
      return { ok: false, error: `Daily limit reached (${dailyCap === Infinity ? "∞" : dailyCap}/day)` };
    }

    try {
      // 1. Mint a collectible row to seed the pet.
      const { data: grant, error: colErr } = await supabase.rpc("grant_collectible", {
        _source: "zoo-take-home",
        _species: a.speciesId,
      });
      const col = grant as { ok?: boolean; id?: string; rarity?: string; error?: string } | null;
      if (colErr || !col) return { ok: false, error: colErr?.message ?? "Could not mint card" };
      if (!col.ok || !col.id) {
        const reason = col.error === "daily_limit" ? "Daily limit reached — come back tomorrow"
          : col.error === "tier_required" ? "This animal is for Ultra keepers"
          : "Could not mint card";
        return { ok: false, error: reason };
      }

      // 2. Insert a fully awake home_pet row linked to that collectible.
      const { error: petErr } = await supabase
        .from("home_pets")
        .insert({
          user_id: user.id,
          species: a.speciesId,
          emoji: a.emoji,
          rarity: col.rarity ?? a.rarity,
          collectible_id: col.id,
          naming_complete: false,
          is_active: false,
          stage: "awake",
        });
      if (petErr) return { ok: false, error: petErr.message };

      // 3. Animate animal walking off-screen.
      animalsRef.current = animalsRef.current.map(x =>
        x.id === a.id ? { ...x, state: "leaving" as const, targetX: 1.05, facing: 1, stateRemaining: 6000 } : x,
      );
      forceRender(n => n + 1);

      // 4. Daily counter + toast.
      takeHomesTodayRef.current += 1;
      saveTakeHomeCount(takeHomesTodayRef.current);
      playMatch();
      toast.success(`🏠 ${a.speciesId} is on the way home!`, {
        description: "Visit the Profile page to meet them.",
      });
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message ?? "Unknown error" };
    }
  }, [user, isPro, isUltra]);

  // Tap shooting star → drop a card
  const handleEventTap = useCallback(async () => {
    if (!event || event.id !== "shooting_star" || !user) return;
    setEvent(null);
    setJoy(j => j + 10);
    // Mint an uncommon collectible
    const animal = ZOO_ANIMAL_POOL.filter(a => a.rarity === "uncommon")[0] ?? ZOO_ANIMAL_POOL[0];
    const { data: grant } = await supabase.rpc("grant_collectible", { _source: "zoo-star" });
    playScore();
    if ((grant as { ok?: boolean } | null)?.ok) {
      toast.success(`🌟 Caught it! ${animal.emoji} added to your cards.`);
    } else {
      toast.success("🌟 Caught it! +10 Joy");
    }
  }, [event, user, setJoy]);

  const sceneWidth = sceneRef.current?.clientWidth ?? 360;
  const sceneHeight = sceneRef.current?.clientHeight ?? 500;
  const baselineY = sceneHeight * PATH_BOTTOM_PCT;

  return (
    <div
      ref={sceneRef}
      className="relative w-full h-full overflow-hidden rounded-lg border border-border touch-none"
      onClick={() => setSelected(null)}
    >
      <ZooSkin skinId={skinId} cyclePhase={cyclePhaseRef.current} />

      {/* Animals layer */}
      <div className="absolute inset-0">
        {animalsRef.current.map(a => (
          <ZooAnimal
            key={a.id}
            animal={a}
            pathWidth={sceneWidth}
            baselineY={baselineY}
            onTap={handleTap}
          />
        ))}
      </div>

      {/* Events layer */}
      <ZooEvents active={event} onTap={handleEventTap} />

      {/* Hint */}
      {animalsRef.current.length > 0 && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-xs text-muted-foreground bg-background/60 backdrop-blur-md rounded-full px-3 py-1 border border-border pointer-events-none">
          tap an animal to interact
        </div>
      )}

      {/* Radial menu */}
      <AnimatePresence>
        {selected && (
          <RadialActionMenu
            x={selected.x}
            y={selected.y}
            highlight={selected.a.need}
            onAction={handleAction}
            onClose={() => setSelected(null)}
          />
        )}
      </AnimatePresence>

      <ExhibitPlaque
        animal={plaque}
        onClose={() => setPlaque(null)}
        onTipped={(t) => {
          animalsRef.current = animalsRef.current.map(x => x.id === t.id ? { ...x, state: "react" as const, stateRemaining: 1200 } : x);
          setJoy(j => j + 5);
        }}
      />

      {/* Take home dialog */}
      <TakeHomeDialog
        animal={takeHomeTarget}
        open={!!takeHomeTarget}
        onClose={() => setTakeHomeTarget(null)}
        onConfirm={handleTakeHome}
      />
    </div>
  );
}

// ── Helpers ────────────────────────────────────────────────────────────────

function todayKey(): string {
  const d = new Date();
  return `pocket-zoo-takehome-${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
function loadTakeHomeCount(): number {
  if (typeof localStorage === "undefined") return 0;
  return Number(localStorage.getItem(todayKey()) ?? "0");
}
function saveTakeHomeCount(n: number) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(todayKey(), String(n));
}
