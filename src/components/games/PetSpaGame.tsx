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
import { PET_COSMETICS_EVENT } from "@/components/home-pet/pet-cosmetics";

/* ── Spa catalog ── */
type Tier = { id: string; name: string; cost: number; mult: number; perks: string };
const TIERS: Tier[] = [
  { id: "guest", name: "Guest Pass", cost: 0, mult: 1, perks: "House products" },
  { id: "vip", name: "VIP Member", cost: 30, mult: 1.6, perks: "Private suites, premium oils" },
  { id: "royal", name: "Royal Obsidian", cost: 90, mult: 2.5, perks: "Every suite reserved, keepsake portrait" },
];

type Program = { id: string; name: string; tagline: string; rooms: number; base: number };
const PROGRAMS: Program[] = [
  { id: "refresh", name: "Refresh", tagline: "Rinse & fluff · 2 suites", rooms: 2, base: 60 },
  { id: "restore", name: "Restore", tagline: "Full ritual · 3 suites", rooms: 3, base: 110 },
  { id: "renew", name: "Renew Signature", tagline: "The complete journey · 4 suites", rooms: 4, base: 180 },
];

type Choice = { prompt: string; options: { label: string; pts: number }[] };
type Room = { id: string; name: string; glyph: string; tone: string; services: string[]; choice: Choice };
const ROOMS: Room[] = [
  { id: "bath", name: "Basalt Bath", glyph: "♨", tone: "from-primary/25", services: ["Warm stone rinse", "Foam cleanse", "Mineral soak"],
    choice: { prompt: "Choose the bath botanical", options: [{ label: "Yuzu", pts: 12 }, { label: "Cedar", pts: 14 }, { label: "Hinoki", pts: 16 }] } },
  { id: "steam", name: "Steam & Fluff", glyph: "≋", tone: "from-accent/25", services: ["Eucalyptus steam", "Towel wrap", "Blow-out fluff"],
    choice: { prompt: "Choose the coat finish", options: [{ label: "Silk", pts: 14 }, { label: "Cloud", pts: 16 }, { label: "Sleek", pts: 12 }] } },
  { id: "groom", name: "Atelier", glyph: "✂", tone: "from-secondary/40", services: ["Precision trim", "Claw polish", "Ear care"],
    choice: { prompt: "Choose the claw polish", options: [{ label: "Onyx", pts: 15 }, { label: "Pearl", pts: 15 }, { label: "Gold leaf", pts: 18 }] } },
  { id: "lounge", name: "Amber Lounge", glyph: "☾", tone: "from-primary/15", services: ["Paw massage", "Aromatherapy", "Mirror reveal"],
    choice: { prompt: "Choose the parting gift", options: [{ label: "Sachet", pts: 14 }, { label: "Ribbon", pts: 16 }, { label: "Portrait", pts: 20 }] } },
];
const SUITES = [{ id: "reception", name: "Reception", glyph: "◇", tone: "from-muted/40" }, ...ROOMS];

type Boutique = { id: string; name: string; cost: number; pts: number };
const BOUTIQUE: Boutique[] = [
  { id: "oil", name: "Camellia Oil", cost: 10, pts: 25 },
  { id: "mask", name: "Paw Mask", cost: 15, pts: 40 },
  { id: "tea", name: "Herbal Tea", cost: 8, pts: 20 },
];

type Gift = { kind: "sachet" | "ribbon" | "portrait" | "finish"; icon: string; title: string; perk: string };
/** What the last suite's choice gives the pet. Lounge gifts are real rewards; shorter programs show their finish. */
function giftFor(roomId: string, label: string): Gift {
  if (roomId === "lounge") {
    if (label === "Sachet") return { kind: "sachet", icon: "🌸", title: "Herbal Sachet", perk: "Stays clean twice as long for 24h" };
    if (label === "Ribbon") return { kind: "ribbon", icon: "🎀", title: "Silk Ribbon", perk: "Wearable bow — equipped now" };
    return { kind: "portrait", icon: "🖼️", title: "Keepsake Portrait", perk: "Added to your Collection" };
  }
  const icon = roomId === "bath" ? "♨" : roomId === "steam" ? "≋" : "✂";
  return { kind: "finish", icon, title: `${label} treatment`, perk: "Signature finish of this visit" };
}

const SERVICE_MS = 1700;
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
  const [pick, setPick] = useState<{ label: string; pts: number; roomId: string } | null>(null);
  const start = useRef(Date.now());

  const gems = user?.gems ?? 0;
  const bill = tier.cost + cart.reduce((s, id) => s + (BOUTIQUE.find((b) => b.id === id)?.cost || 0), 0);
  // Programs play the first N rooms so every journey starts with the bath.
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

  useEffect(() => {
    if (phase !== "room" || !room) return;
    const t = setTimeout(() => {
      playScore(false);
      if (svcIdx < room.services.length - 1) setSvcIdx((i) => i + 1);
      else setPhase("choice");
    }, SERVICE_MS);
    return () => clearTimeout(t);
  }, [phase, svcIdx, room]);

  const choose = (label: string, pts: number) => {
    playSelect();
    setPoints((p) => p + pts);
    setPick({ label, pts, roomId: room?.id || "" });
    if (roomIdx < rooms.length - 1) { setRoomIdx((i) => i + 1); setSvcIdx(0); setPhase("room"); }
    else { playVictory(); setPhase("exit"); }
  };

  const total = Math.round(((program?.base || 0) + points) * tier.mult);
  const gift = pick ? giftFor(pick.roomId, pick.label) : null;
  const checkout = async () => {
    const dur = Math.floor((Date.now() - start.current) / 1000);
    setFinal({ score: total, dur });
    setPhase("over");
    onGameOver(total, dur, true);
    if (!user || !pet) return;
    const now = new Date().toISOString();
    // Every spa visit actually washes the pet on stage.
    const wash: Record<string, unknown> = { cleanliness_value: 100, cleanliness_updated_at: now };
    if (gift?.kind === "sachet") {
      wash.happiness_value = 100; wash.happiness_updated_at = now;
      try { localStorage.setItem(`gz_sachet_until_${pet.id}`, String(Date.now() + 24 * 3600 * 1000)); } catch { /* noop */ }
    }
    await supabase.from("home_pets").update(wash as any).eq("id", pet.id).eq("user_id", user.id);
    if (gift?.kind === "ribbon") {
      const { data: item } = await supabase.from("gem_store_items").select("id").eq("metadata->>overlay", "ribbon").maybeSingle();
      if (item) {
        const { data: owned } = await supabase.from("user_purchases").select("id").eq("user_id", user.id).eq("item_id", item.id).maybeSingle();
        if (!owned) await supabase.from("user_purchases").insert({ user_id: user.id, item_id: item.id, gems_spent: 0 });
        await supabase.from("user_active_cosmetics").delete().eq("user_id", user.id).eq("slot", "pet_head").is("game_id", null);
        await supabase.from("user_active_cosmetics").insert({ user_id: user.id, slot: "pet_head", item_id: item.id, game_id: null });
        window.dispatchEvent(new Event(PET_COSMETICS_EVENT));
      }
    }
    if (gift?.kind === "portrait") {
      const date = new Date().toLocaleDateString();
      await supabase.from("collectibles").insert({ user_id: user.id, name: `${pet.name}'s Spa Portrait · ${date}`, icon: "🖼️", rarity: "rare", game_id: `spa-portrait-${pet.id}-${Date.now()}` });
      refreshProfile();
    }
    window.dispatchEvent(new Event("gamezoo:pet-refresh"));
  };

  const restart = () => {
    setPhase("reception"); setCart([]); setProgram(null); setRoomIdx(0); setSvcIdx(0); setPoints(0); setTier(TIERS[0]); setPick(null);
  };

  if (phase === "over") {
    return <GameOverScreen gameId={gameId} score={final.score} durationSeconds={final.dur} onRestart={restart} skipSave outcome="complete" statLine={`${tier.name} · ${program?.name}`} completionSummary={gift ? `${gift.title} · ${gift.perk}` : 'Spa visit complete'} />;
  }

  const petName = pet?.name || "Your pet";
  const inRoom = phase === "room" || phase === "choice" || phase === "exit";
  const petSuite = inRoom && room ? ROOMS.indexOf(room) + 1 : 0;
  const working = phase === "room";

  return (
    <div className="mx-auto w-full max-w-5xl px-2 py-2 touch-none select-none">
      <div className="relative flex h-[min(72vh,560px)] min-h-[440px] flex-col overflow-hidden rounded-2xl border border-primary/40 bg-card/80 shadow-[0_0_30px_hsl(var(--primary)/0.15)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-primary/20 px-4 py-2">
          <div>
            <p className="font-display text-[9px] tracking-[0.35em] text-primary/80">THE OBSIDIAN ONSEN</p>
            <p className="font-display text-sm text-foreground">{tier.name}{program ? ` · ${program.name}` : ""}</p>
          </div>
          {phase !== "reception" && <p className="font-mono text-sm text-primary">✦ {points}</p>}
        </div>

        {/* Pavilion */}
        <div className="relative flex-1 px-2 pt-3">
          <div className="relative grid h-full grid-cols-5 gap-1">
            {SUITES.map((s, i) => {
              const booked = i === 0 || rooms.some((r) => r.id === s.id);
              const active = i === petSuite;
              return (
                <div key={s.id}
                  className={`relative flex flex-col overflow-hidden rounded-t-[999px] border bg-gradient-to-b ${s.tone} to-background transition ${active ? "border-primary shadow-[0_0_18px_hsl(var(--primary)/0.35)]" : "border-border/60"} ${program && !booked ? "opacity-30" : ""}`}>
                  <div className="mt-4 text-center text-lg text-primary/70">{s.glyph}</div>
                  <p className="mt-1 px-0.5 text-center font-display text-[8px] leading-tight tracking-widest text-muted-foreground sm:text-[10px]">{s.name.toUpperCase()}</p>
                  {active && working && Array.from({ length: 5 }).map((_, k) => (
                    <motion.span key={k} className="absolute h-1.5 w-1.5 rounded-full bg-primary/50"
                      style={{ left: `${12 + k * 18}%`, bottom: 30 }}
                      animate={{ y: [0, -120], opacity: [0.8, 0] }}
                      transition={{ duration: 2.2, repeat: Infinity, delay: k * 0.35 }} />
                  ))}
                  <div className="mt-auto h-6 border-t border-primary/20 bg-muted/30" />
                </div>
              );
            })}
            {/* Walkway + pet */}
            <motion.div className="pointer-events-none absolute bottom-5 z-10 -translate-x-1/2"
              animate={{ left: `${(petSuite + 0.5) * 20}%` }}
              transition={{ type: "spring", stiffness: 40, damping: 14 }}>
              <motion.div animate={{ y: [0, -4, 0] }} transition={{ duration: 1.6, repeat: Infinity }}>
                {sprite ? <PixelAnimal sprite={sprite} scale={2} /> : <span className="text-3xl">🐾</span>}
              </motion.div>
            </motion.div>
          </div>
        </div>

        {/* Status strip */}
        <div className="h-14 border-t border-primary/20 px-4 py-2 text-xs">
          {working && room ? (
            <div className="flex items-center justify-between gap-2">
              <span className="font-display tracking-widest text-primary">{room.name.toUpperCase()}</span>
              <span className="text-foreground">◌ {room.services[svcIdx]}…</span>
              <span className="text-muted-foreground">{svcIdx + 1}/{room.services.length}</span>
            </div>
          ) : (
            <p className="text-muted-foreground">{petName} is {phase === "reception" ? "checking in" : phase === "program" ? "robed and waiting" : "relaxing"}.</p>
          )}
          <div className="mt-2 flex gap-1">
            {rooms.map((r, i) => <div key={r.id} className={`h-1 flex-1 rounded-full ${i < roomIdx || phase === "exit" ? "bg-primary" : i === roomIdx && inRoom ? "bg-primary/50" : "bg-muted"}`} />)}
          </div>
        </div>

        {/* Choice card overlays */}
        <AnimatePresence>
          {phase !== "room" && (
            <motion.div key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 z-20 flex items-center justify-center bg-background/60 p-3 backdrop-blur-sm">
              <motion.div initial={{ y: 20, scale: 0.96 }} animate={{ y: 0, scale: 1 }}
                className="max-h-full w-full max-w-md overflow-y-auto scrollbar-hide rounded-2xl border border-primary/50 bg-card p-4 shadow-[0_0_40px_hsl(var(--primary)/0.25)]">
                {phase === "reception" && (
                  <div className="space-y-3">
                    <p className="font-display text-[10px] tracking-[0.3em] text-primary">RECEPTION · MEMBERSHIP</p>
                    {TIERS.map((t) => (
                      <button key={t.id} onClick={() => { playSelect(); setTier(t); }}
                        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition ${tier.id === t.id ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"}`}>
                        <span><span className="block font-display text-sm text-foreground">{t.name}</span><span className="text-[11px] text-muted-foreground">{t.perks}</span></span>
                        <span className="text-right text-xs text-primary">{t.cost ? `💎 ${t.cost}` : "Free"}<br />×{t.mult}</span>
                      </button>
                    ))}
                    <p className="pt-1 font-display text-[10px] tracking-[0.3em] text-muted-foreground">BOUTIQUE</p>
                    <div className="grid grid-cols-3 gap-2">
                      {BOUTIQUE.map((b) => {
                        const on = cart.includes(b.id);
                        return (
                          <button key={b.id} onClick={() => { playSelect(); setCart((c) => on ? c.filter((x) => x !== b.id) : [...c, b.id]); }}
                            className={`rounded-lg border p-2 text-left transition ${on ? "border-accent bg-accent/10" : "border-border hover:border-accent/50"}`}>
                            <p className="text-[11px] text-foreground">{b.name}</p>
                            <p className="text-[10px] text-accent">💎{b.cost} · +{b.pts}</p>
                          </button>
                        );
                      })}
                    </div>
                    {err && <p className="text-sm text-destructive">{err}</p>}
                    <Button className="w-full" disabled={busy} onClick={admit}>
                      {bill ? `Admit ${petName} · 💎 ${bill}` : `Admit ${petName}`}
                    </Button>
                  </div>
                )}
                {phase === "program" && (
                  <div className="space-y-2">
                    <p className="font-display text-[10px] tracking-[0.3em] text-primary">CHOOSE A PROGRAM</p>
                    {PROGRAMS.map((p) => (
                      <button key={p.id} onClick={() => { playSelect(); setProgram(p); setRoomIdx(0); setSvcIdx(0); setPhase("room"); }}
                        className="w-full rounded-lg border border-border px-3 py-2.5 text-left transition hover:border-primary hover:bg-primary/5">
                        <p className="font-display text-sm text-foreground">{p.name}</p>
                        <p className="text-xs text-muted-foreground">{p.tagline} · {p.base} pts</p>
                      </button>
                    ))}
                  </div>
                )}
                {phase === "choice" && room && (
                  <div className="space-y-3">
                    <p className="font-display text-[10px] tracking-[0.3em] text-primary">{room.name.toUpperCase()}</p>
                    <p className="text-sm text-foreground">{room.choice.prompt}</p>
                    <div className="grid grid-cols-3 gap-2">
                      {room.choice.options.map((o) => (
                        <Button key={o.label} variant="outline" size="sm" onClick={() => choose(o.label, o.pts)}>{o.label}</Button>
                      ))}
                    </div>
                  </div>
                )}
                {phase === "exit" && (
                  <div className="space-y-3 text-center">
                    <p className="font-display text-base text-foreground">{petName} is glowing.</p>
                    {gift && (
                      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                        className="flex items-center gap-3 rounded-xl border border-accent/60 bg-accent/10 p-3 text-left shadow-[0_0_18px_hsl(var(--accent)/0.3)]">
                        <motion.span className="text-3xl" animate={{ scale: [1, 1.12, 1] }} transition={{ duration: 1.6, repeat: Infinity }}>{gift.icon}</motion.span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-display text-[9px] tracking-[0.3em] text-accent">{gift.kind === "finish" ? "SIGNATURE FINISH" : "PARTING GIFT"}</span>
                          <span className="block truncate font-display text-sm text-foreground">{gift.title}</span>
                          <span className="block text-[11px] text-muted-foreground">{gift.perk}</span>
                        </span>
                        <span className="font-mono text-xs text-accent">+{pick?.pts}</span>
                      </motion.div>
                    )}
                    <p className="text-sm text-muted-foreground">{(program?.base || 0) + points} pts × {tier.mult}</p>
                    <Button className="w-full" onClick={checkout}>Check out · {total} pts</Button>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
