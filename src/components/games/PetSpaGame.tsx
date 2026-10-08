import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import GameOverScreen from "./GameOverScreen";
import PixelAnimal from "@/components/collectibles/PixelAnimal";
import { getAnimalById } from "@/lib/pixel-animals";
import { useActivePet } from "@/lib/pet-sprite";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { playSelect, playScore, playVictory, playInvalid } from "@/lib/game-sounds";
import type { GameComponentProps } from "@/pages/GamePage";

/* ── Spa catalog ── */
type Tier = { id: string; name: string; cost: number; mult: number; perks: string };
const TIERS: Tier[] = [
  { id: "guest", name: "Guest Pass", cost: 0, mult: 1, perks: "Standard suites, house products" },
  { id: "vip", name: "VIP Member", cost: 30, mult: 1.6, perks: "Private suites, premium oils, priority therapists" },
  { id: "royal", name: "Royal Obsidian", cost: 90, mult: 2.5, perks: "Every suite reserved, rare botanicals, keepsake portrait" },
];

type Program = { id: string; name: string; tagline: string; rooms: number; base: number };
const PROGRAMS: Program[] = [
  { id: "refresh", name: "Refresh", tagline: "Rinse & fluff · 2 rooms", rooms: 2, base: 60 },
  { id: "restore", name: "Restore", tagline: "Full ritual · 3 rooms", rooms: 3, base: 110 },
  { id: "renew", name: "Renew Signature", tagline: "The complete journey · 4 rooms", rooms: 4, base: 180 },
];

type Choice = { prompt: string; options: { label: string; pts: number }[] };
type Room = { id: string; name: string; tone: string; services: string[]; choice: Choice };
const ROOMS: Room[] = [
  { id: "bath", name: "Basalt Bath", tone: "from-primary/20", services: ["Warm stone rinse", "Foam cleanse", "Mineral soak"],
    choice: { prompt: "Choose the bath botanical", options: [{ label: "Yuzu", pts: 12 }, { label: "Cedar", pts: 14 }, { label: "Hinoki", pts: 16 }] } },
  { id: "steam", name: "Steam & Fluff", tone: "from-accent/20", services: ["Eucalyptus steam", "Towel wrap", "Blow-out fluff"],
    choice: { prompt: "Choose the coat finish", options: [{ label: "Silk", pts: 14 }, { label: "Cloud", pts: 16 }, { label: "Sleek", pts: 12 }] } },
  { id: "groom", name: "Grooming Atelier", tone: "from-secondary/30", services: ["Precision trim", "Claw polish", "Ear care"],
    choice: { prompt: "Choose the claw polish", options: [{ label: "Onyx", pts: 15 }, { label: "Pearl", pts: 15 }, { label: "Gold leaf", pts: 18 }] } },
  { id: "lounge", name: "Amber Lounge", tone: "from-primary/10", services: ["Paw massage", "Aromatherapy", "Mirror reveal"],
    choice: { prompt: "Choose the parting gift", options: [{ label: "Lavender sachet", pts: 14 }, { label: "Silk ribbon", pts: 16 }, { label: "Portrait print", pts: 20 }] } },
];

type Boutique = { id: string; name: string; cost: number; pts: number; note: string };
const BOUTIQUE: Boutique[] = [
  { id: "oil", name: "Camellia Coat Oil", cost: 10, pts: 25, note: "Extra shine in the bath" },
  { id: "mask", name: "Charcoal Paw Mask", cost: 15, pts: 40, note: "Deep-clean paws" },
  { id: "tea", name: "Calming Herbal Tea", cost: 8, pts: 20, note: "Relaxed for every room" },
];

const SERVICE_MS = 1800;
type Phase = "reception" | "program" | "room" | "choice" | "exit" | "over";

export default function PetSpaGame({ gameId, onGameOver }: GameComponentProps) {
  const pet = useActivePet();
  const { user, refreshProfile } = useAuth();
  const sprite = getAnimalById(pet?.species || "") || getAnimalById("cat") || null;
  const [phase, setPhase] = useState<Phase>("reception");
  const [tier, setTier] = useState<Tier>(TIERS[0]);
  const [cart, setCart] = useState<string[]>([]);
  const [program, setProgram] = useState<Program | null>(null);
  const [roomIdx, setRoomIdx] = useState(0);
  const [svcIdx, setSvcIdx] = useState(0);
  const [points, setPoints] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [final, setFinal] = useState({ score: 0, dur: 0 });
  const start = useRef(Date.now());

  const gems = user?.gems ?? 0;
  const bill = tier.cost + cart.reduce((s, id) => s + (BOUTIQUE.find((b) => b.id === id)?.cost || 0), 0);
  // Programs play the first N rooms so the journey always starts with the bath
  // and matches each program's tagline (Refresh = rinse & fluff, Restore = full ritual).
  const rooms = program ? ROOMS.slice(0, program.rooms) : [];
  const room = rooms[roomIdx];

  const admit = useCallback(async () => {
    setErr(null);
    if (bill > 0) {
      if (!user) { setErr("Sign in to book paid services."); playInvalid(); return; }
      if (gems < bill) { setErr("Not enough gems for this booking."); playInvalid(); return; }
      setBusy(true);
      const { error } = await supabase.from("profiles").update({ gems: gems - bill }).eq("user_id", user.id);
      setBusy(false);
      if (error) { setErr("Payment failed — try again."); return; }
      refreshProfile();
    }
    playSelect();
    start.current = Date.now();
    setPoints(cart.reduce((s, id) => s + (BOUTIQUE.find((b) => b.id === id)?.pts || 0), 0));
    setPhase("program");
  }, [bill, user, gems, cart, refreshProfile]);

  // Auto-run services in the current room
  useEffect(() => {
    if (phase !== "room" || !room) return;
    const t = setTimeout(() => {
      playScore(false);
      if (svcIdx < room.services.length - 1) setSvcIdx((i) => i + 1);
      else setPhase("choice");
    }, SERVICE_MS);
    return () => clearTimeout(t);
  }, [phase, svcIdx, room]);

  const choose = (pts: number) => {
    playSelect();
    setPoints((p) => p + pts);
    if (roomIdx < rooms.length - 1) { setRoomIdx((i) => i + 1); setSvcIdx(0); setPhase("room"); }
    else { playVictory(); setPhase("exit"); }
  };

  const checkout = () => {
    const score = Math.round(((program?.base || 0) + points) * tier.mult);
    const dur = Math.floor((Date.now() - start.current) / 1000);
    setFinal({ score, dur });
    setPhase("over");
    onGameOver(score, dur);
  };

  const restart = () => {
    setPhase("reception"); setCart([]); setProgram(null); setRoomIdx(0); setSvcIdx(0); setPoints(0); setTier(TIERS[0]);
  };

  if (phase === "over") {
    return <GameOverScreen gameId={gameId} score={final.score} durationSeconds={final.dur} onRestart={restart} skipSave statLine={`${tier.name} · ${program?.name}`} />;
  }

  const petName = pet?.name || "Your pet";
  const PetView = ({ scale = 4, cls = "" }: { scale?: number; cls?: string }) =>
    sprite ? <div className={cls}><PixelAnimal sprite={sprite} scale={scale} /></div> : <div className="text-6xl">🐾</div>;

  return (
    <div className="mx-auto w-full max-w-3xl px-3 py-4 touch-none select-none">
      <div className="rounded-2xl border border-primary/40 bg-card/80 p-4 sm:p-6 shadow-[0_0_30px_hsl(var(--primary)/0.15)]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="font-display text-[10px] tracking-[0.3em] text-primary/80">THE OBSIDIAN ONSEN</p>
            <h2 className="font-display text-lg text-foreground">Pet Spa</h2>
          </div>
          {phase !== "reception" && <p className="font-mono text-sm text-primary">✦ {points} pts</p>}
        </div>

        <AnimatePresence mode="wait">
          {phase === "reception" && (
            <motion.div key="rec" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-5">
              <div className="flex items-center gap-4 rounded-xl bg-muted/30 p-3">
                <PetView scale={2.5} />
                <div>
                  <p className="text-xs text-muted-foreground">Reception · Check-in</p>
                  <p className="font-display text-base text-foreground">{petName}</p>
                  <p className="text-xs text-muted-foreground">Select a membership to admit your guest.</p>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                {TIERS.map((t) => (
                  <button key={t.id} onClick={() => { playSelect(); setTier(t); }}
                    className={`rounded-xl border p-3 text-left transition ${tier.id === t.id ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"}`}>
                    <p className="font-display text-sm text-foreground">{t.name}</p>
                    <p className="text-xs text-primary">{t.cost ? `💎 ${t.cost}` : "Free"} · ×{t.mult} pts</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">{t.perks}</p>
                  </button>
                ))}
              </div>

              <div>
                <p className="mb-2 font-display text-[11px] tracking-widest text-muted-foreground">SPA BOUTIQUE</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {BOUTIQUE.map((b) => {
                    const on = cart.includes(b.id);
                    return (
                      <button key={b.id} onClick={() => { playSelect(); setCart((c) => on ? c.filter((x) => x !== b.id) : [...c, b.id]); }}
                        className={`rounded-xl border p-3 text-left transition ${on ? "border-accent bg-accent/10" : "border-border hover:border-accent/50"}`}>
                        <p className="text-sm text-foreground">{b.name}</p>
                        <p className="text-xs text-accent">💎 {b.cost} · +{b.pts} pts</p>
                        <p className="text-[11px] text-muted-foreground">{b.note}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {err && <p className="text-sm text-destructive">{err}</p>}
              <Button className="w-full" disabled={busy} onClick={admit}>
                {bill ? `Admit ${petName} · 💎 ${bill}` : `Admit ${petName}`}
              </Button>
            </motion.div>
          )}

          {phase === "program" && (
            <motion.div key="prog" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
              <p className="text-sm text-muted-foreground">{petName} is robed and ready. Choose a program.</p>
              {PROGRAMS.map((p) => (
                <button key={p.id} onClick={() => { playSelect(); setProgram(p); setRoomIdx(0); setSvcIdx(0); setPhase("room"); }}
                  className="w-full rounded-xl border border-border p-4 text-left transition hover:border-primary hover:bg-primary/5">
                  <p className="font-display text-sm text-foreground">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.tagline} · {p.base} base pts</p>
                </button>
              ))}
            </motion.div>
          )}

          {(phase === "room" || phase === "choice") && room && (
            <motion.div key={room.id} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} className="space-y-4">
              <div className="flex gap-1">
                {rooms.map((r, i) => (
                  <div key={r.id} className={`h-1 flex-1 rounded-full ${i <= roomIdx ? "bg-primary" : "bg-muted"}`} />
                ))}
              </div>
              <p className="font-display text-xs tracking-widest text-primary">ROOM {roomIdx + 1} · {room.name.toUpperCase()}</p>
              <div className={`relative flex h-48 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b ${room.tone} to-background`}>
                {phase === "room" && Array.from({ length: 8 }).map((_, i) => (
                  <motion.span key={i} className="absolute h-2 w-2 rounded-full bg-primary/40"
                    style={{ left: `${10 + i * 11}%`, bottom: 0 }}
                    animate={{ y: [-10, -180], opacity: [0.7, 0] }}
                    transition={{ duration: 2.5, repeat: Infinity, delay: i * 0.3 }} />
                ))}
                <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 2, repeat: Infinity }}>
                  <PetView scale={4} />
                </motion.div>
              </div>
              <ul className="space-y-1">
                {room.services.map((s, i) => {
                  const done = phase === "choice" || i < svcIdx;
                  const active = phase === "room" && i === svcIdx;
                  return (
                    <li key={s} className={`flex items-center gap-2 text-sm ${done ? "text-foreground" : active ? "text-primary" : "text-muted-foreground"}`}>
                      <span>{done ? "✓" : active ? "◌" : "·"}</span>{s}{active && <span className="text-xs">…</span>}
                    </li>
                  );
                })}
              </ul>
              {phase === "choice" && (
                <div className="rounded-xl border border-primary/40 p-3">
                  <p className="mb-2 text-sm text-foreground">{room.choice.prompt}</p>
                  <div className="grid grid-cols-3 gap-2">
                    {room.choice.options.map((o) => (
                      <Button key={o.label} variant="outline" size="sm" onClick={() => choose(o.pts)}>{o.label}</Button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {phase === "exit" && (
            <motion.div key="exit" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4 text-center">
              <PetView scale={5} cls="flex justify-center" />
              <p className="font-display text-base text-foreground">{petName} is glowing.</p>
              <p className="text-sm text-muted-foreground">
                {program?.name} · {tier.name} — {(program?.base || 0) + points} pts × {tier.mult}
              </p>
              <Button className="w-full" onClick={checkout}>Check out · collect {Math.round(((program?.base || 0) + points) * tier.mult)} pts</Button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
