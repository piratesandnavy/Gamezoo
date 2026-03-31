import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { GameComponentProps } from "@/pages/GamePage";
import type { DifficultyLevel } from "@/hooks/use-difficulty";
import { useDifficulty, BASE_MULTIPLIERS } from "@/hooks/use-difficulty";
import DifficultyPicker from "./DifficultyPicker";
import DifficultyBadge from "./DifficultyBadge";
import { useScreenShake } from "@/hooks/use-screen-shake";
import { playCapture, playScore, playGameOver, playLevelUp, playInvalid, playMatch, playCheck, playUIClick } from "@/lib/game-sounds";
import { Crown, Lock, Diamond, ShoppingBag, RotateCcw, ArrowLeft, Heart, Home } from "lucide-react";
import { useSpaceStart } from "@/hooks/use-space-start";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { purchaseItem, equipCosmetic, type StoreItem, type CosmeticSlot } from "@/lib/gem-store";
import { toast } from "sonner";
import AnimalCanvas from "./zoo-keeper/AnimalCanvas";
import type { AnimalState, AccessoryType, AnimalMood, EvolutionStage } from "./zoo-keeper/AnimalCanvas";

/* ── Animal definitions ── */
interface AnimalDef {
  id: string;
  name: string;
  emoji: string;
  tier: "free" | "pro";
  traits: { hungerMod: number; cleanMod: number; joyMod: number; energyMod: number };
  color: string;
  desc: string;
}

const ANIMALS: AnimalDef[] = [
  { id: "dog",     name: "Dog",     emoji: "🐕", tier: "free", traits: { hungerMod: 1.2, cleanMod: 1.0, joyMod: 0.8, energyMod: 1.0 }, color: "hsl(30 60% 50%)",  desc: "Gets hungry fast, stays happy" },
  { id: "cat",     name: "Cat",     emoji: "🐱", tier: "free", traits: { hungerMod: 0.9, cleanMod: 1.3, joyMod: 1.1, energyMod: 0.8 }, color: "hsl(45 70% 55%)",  desc: "Fussy about cleanliness" },
  { id: "hamster", name: "Hamster", emoji: "🐹", tier: "free", traits: { hungerMod: 1.0, cleanMod: 0.9, joyMod: 1.0, energyMod: 1.3 }, color: "hsl(25 55% 60%)",  desc: "Burns energy quickly" },
  { id: "rabbit",  name: "Rabbit",  emoji: "🐰", tier: "free", traits: { hungerMod: 1.1, cleanMod: 1.0, joyMod: 1.2, energyMod: 0.9 }, color: "hsl(0 0% 80%)",    desc: "Needs lots of play" },
  { id: "frog",    name: "Frog",    emoji: "🐸", tier: "free", traits: { hungerMod: 0.8, cleanMod: 1.1, joyMod: 0.9, energyMod: 1.0 }, color: "hsl(120 50% 45%)", desc: "Easy-going, balanced" },
  { id: "lion",    name: "Lion",    emoji: "🦁", tier: "pro",  traits: { hungerMod: 1.5, cleanMod: 0.7, joyMod: 0.6, energyMod: 0.8 }, color: "hsl(40 80% 50%)",  desc: "Very hungry, easy to please" },
  { id: "panda",   name: "Panda",   emoji: "🐼", tier: "pro",  traits: { hungerMod: 1.3, cleanMod: 0.8, joyMod: 0.7, energyMod: 0.7 }, color: "hsl(0 0% 70%)",    desc: "Lazy, always eating" },
  { id: "penguin", name: "Penguin", emoji: "🐧", tier: "pro",  traits: { hungerMod: 0.9, cleanMod: 0.6, joyMod: 0.8, energyMod: 0.9 }, color: "hsl(200 60% 50%)", desc: "Clean by nature" },
  { id: "fox",     name: "Fox",     emoji: "🦊", tier: "pro",  traits: { hungerMod: 1.0, cleanMod: 0.9, joyMod: 0.9, energyMod: 0.7 }, color: "hsl(20 80% 50%)",  desc: "Balanced, high stamina" },
  { id: "dragon",  name: "Dragon",  emoji: "🐉", tier: "pro",  traits: { hungerMod: 1.8, cleanMod: 0.5, joyMod: 0.5, energyMod: 0.6 }, color: "hsl(0 70% 50%)",   desc: "Ravenous, but majestic" },
];

/* ── Stats ── */
interface Stats { hunger: number; clean: number; joy: number; energy: number; }

const STAT_META: { key: keyof Stats; label: string; emoji: string; colors: [string, string, string] }[] = [
  { key: "hunger", label: "Hunger",      emoji: "🍖", colors: ["hsl(0 70% 50%)", "hsl(45 90% 50%)", "hsl(120 60% 45%)"] },
  { key: "clean",  label: "Cleanliness", emoji: "🛁", colors: ["hsl(0 70% 50%)", "hsl(45 90% 50%)", "hsl(200 70% 50%)"] },
  { key: "joy",    label: "Happiness",   emoji: "🎾", colors: ["hsl(0 70% 50%)", "hsl(45 90% 50%)", "hsl(280 60% 55%)"] },
  { key: "energy", label: "Energy",      emoji: "💤", colors: ["hsl(0 70% 50%)", "hsl(45 90% 50%)", "hsl(50 80% 50%)"] },
];

/* ── Actions ── */
interface ActionDef {
  id: string; label: string; emoji: string; cooldown: number;
  effect: (s: Stats) => Stats;
  particle: string;
}

const ACTIONS: ActionDef[] = [
  { id: "feed",  label: "Feed",  emoji: "🍖", cooldown: 2500, particle: "🍗",
    effect: (s) => ({ ...s, hunger: Math.min(100, s.hunger + 25), energy: Math.max(0, s.energy - 5) }) },
  { id: "wash",  label: "Wash",  emoji: "🛁", cooldown: 3000, particle: "🫧",
    effect: (s) => ({ ...s, clean: Math.min(100, s.clean + 30), energy: Math.max(0, s.energy - 10) }) },
  { id: "play",  label: "Play",  emoji: "🎾", cooldown: 2500, particle: "❤️",
    effect: (s) => ({ ...s, joy: Math.min(100, s.joy + 20), energy: Math.max(0, s.energy - 15) }) },
  { id: "sleep", label: "Sleep", emoji: "💤", cooldown: 4000, particle: "💤",
    effect: (s) => ({ ...s, energy: Math.min(100, s.energy + 40) }) },
];

/* ── Particles ── */
interface Particle { id: number; emoji: string; x: number; y: number; }

const BASE_DECAY = 2.5; // per second at normal

export default function ZooKeeperGame({ gameId, onGameOver }: GameComponentProps) {
  const { user } = useAuth();
  const isPro = user?.isSubscribed || user?.subscriptionTier === "pro" || user?.subscriptionTier === "ultra";

  // Phases
  const [phase, setPhase] = useState<"select" | "play">("select");
  const [animal, setAnimal] = useState<AnimalDef | null>(null);
  const [baseDifficulty, setBaseDifficulty] = useState<DifficultyLevel>("normal");

  // Game state
  const [stats, setStats] = useState<Stats>({ hunger: 100, clean: 100, joy: 100, energy: 100 });
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [sleeping, setSleeping] = useState(false);
  const [deathCause, setDeathCause] = useState<keyof Stats | null>(null);
  const [survivalTime, setSurvivalTime] = useState(0);
  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
  const [particles, setParticles] = useState<Particle[]>([]);
  const [dangerStats, setDangerStats] = useState<Set<string>>(new Set());
  const [animalState, setAnimalState] = useState<AnimalState>("idle");
  const particleIdRef = useRef(0);
  const actionTimerRef = useRef<number | null>(null);

  // Accessory system
  const [activeAccessory, setActiveAccessory] = useState<AccessoryType>(null);
  const [ownedAccessories, setOwnedAccessories] = useState<{ itemId: string; accessory: AccessoryType; name: string; icon: string; cost: number; rarity: string }[]>([]);
  const [shopItems, setShopItems] = useState<StoreItem[]>([]);
  const [showShop, setShowShop] = useState(false);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  // Load accessories
  useEffect(() => {
    async function loadAccessories() {
      // Fetch shop items
      const { data: items } = await supabase
        .from("gem_store_items")
        .select("*")
        .eq("sub_category", "zoo_accessory")
        .eq("is_active", true)
        .order("cost", { ascending: true });
      if (items) setShopItems(items as unknown as StoreItem[]);

      if (!user?.id) return;

      // Fetch owned
      const { data: purchases } = await supabase
        .from("user_purchases")
        .select("item_id")
        .eq("user_id", user.id);
      const ownedIds = new Set((purchases || []).map(p => p.item_id));

      if (items) {
        const owned = (items as unknown as StoreItem[])
          .filter(i => ownedIds.has(i.id))
          .map(i => ({
            itemId: i.id,
            accessory: (i.metadata as Record<string, string>).accessory as AccessoryType,
            name: i.name,
            icon: i.icon,
            cost: i.cost,
            rarity: i.rarity,
          }));
        setOwnedAccessories(owned);
      }

      // Fetch equipped
      const { data: equipped } = await supabase
        .from("user_active_cosmetics")
        .select("item_id")
        .eq("user_id", user.id)
        .eq("slot", "zoo_accessory");
      if (equipped && equipped.length > 0 && items) {
        const equippedItem = (items as unknown as StoreItem[]).find(i => i.id === equipped[0].item_id);
        if (equippedItem) {
          setActiveAccessory((equippedItem.metadata as Record<string, string>).accessory as AccessoryType);
        }
      }
    }
    loadAccessories();
  }, [user?.id]);

  const handleBuyAccessory = useCallback(async (item: StoreItem) => {
    if (!user?.id) { toast.error("Log in to buy accessories"); return; }
    setBuyingId(item.id);
    const result = await purchaseItem(user.id, item, user.gems);
    if (result.success) {
      toast.success(`Bought ${item.name}!`);
      const acc = (item.metadata as Record<string, string>).accessory as AccessoryType;
      setOwnedAccessories(prev => [...prev, { itemId: item.id, accessory: acc, name: item.name, icon: item.icon, cost: item.cost, rarity: item.rarity }]);
      playCapture();
    } else {
      toast.error(result.error || "Purchase failed");
    }
    setBuyingId(null);
  }, [user?.id, user?.gems]);

  const handleEquipAccessory = useCallback(async (itemId: string, accessory: AccessoryType) => {
    if (!user?.id) return;
    if (activeAccessory === accessory) {
      // Unequip
      await supabase.from("user_active_cosmetics").delete().eq("user_id", user.id).eq("slot", "zoo_accessory");
      setActiveAccessory(null);
      playUIClick();
    } else {
      await equipCosmetic(user.id, itemId, "zoo_accessory" as CosmeticSlot, "zoo-keeper");
      setActiveAccessory(accessory);
      playUIClick();
    }
  }, [user?.id, activeAccessory]);

  const scoreRef = useRef(0);
  const statsRef = useRef(stats);
  statsRef.current = stats;
  scoreRef.current = score;

  const difficulty = useDifficulty(score, baseDifficulty);
  const { shakeClass, triggerShake } = useScreenShake();

  const startTimeRef = useRef(0);
  const lastTickRef = useRef(0);
  const gameOverRef = useRef(false);
  const rafRef = useRef(0);
  const sleepTimerRef = useRef<number | null>(null);

  // Milestone tracking
  const lastMilestoneRef = useRef(0);
  const prevEvolutionStageRef = useRef<EvolutionStage>(0);

  // Derive evolution stage from score
  const evolutionStage: EvolutionStage = score < 60 ? 0 : score < 180 ? 1 : 2;
  const STAGE_NAMES = ["Baby", "Teen", "Adult"];

  // Detect evolution transitions
  useEffect(() => {
    if (evolutionStage > prevEvolutionStageRef.current && phase === "play") {
      playLevelUp();
      toast.success(`Your ${animal?.name} evolved to ${STAGE_NAMES[evolutionStage]}! ⭐`);
    }
    prevEvolutionStageRef.current = evolutionStage;
  }, [evolutionStage, phase, animal?.name]);

  /* ── Start game ── */
  const startGame = useCallback((a: AnimalDef) => {
    setAnimal(a);
    setStats({ hunger: 100, clean: 100, joy: 100, energy: 100 });
    setScore(0);
    setGameOver(false);
    setSleeping(false);
    setDeathCause(null);
    setSurvivalTime(0);
    setCooldowns({});
    setParticles([]);
    setDangerStats(new Set());
    gameOverRef.current = false;
    scoreRef.current = 0;
    lastMilestoneRef.current = 0;
    prevEvolutionStageRef.current = 0;
    startTimeRef.current = performance.now();
    lastTickRef.current = performance.now();
    setPhase("play");
  }, []);

  /* ── Game loop ── */
  useEffect(() => {
    if (phase !== "play" || gameOver || !animal) return;

    const tick = () => {
      const now = performance.now();
      const dt = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;

      const speedMult = BASE_MULTIPLIERS[baseDifficulty].speed;
      const traits = animal.traits;

      setStats(prev => {
        const next: Stats = {
          hunger: Math.max(0, prev.hunger - BASE_DECAY * speedMult * traits.hungerMod * dt),
          clean:  Math.max(0, prev.clean  - BASE_DECAY * speedMult * traits.cleanMod  * dt),
          joy:    Math.max(0, prev.joy    - BASE_DECAY * speedMult * traits.joyMod    * dt),
          energy: Math.max(0, prev.energy - BASE_DECAY * speedMult * traits.energyMod * dt * 0.6),
        };

        // Check danger
        const newDanger = new Set<string>();
        for (const sm of STAT_META) {
          if (next[sm.key] < 15) newDanger.add(sm.key);
        }
        if (newDanger.size > 0) setDangerStats(newDanger);
        else setDangerStats(new Set());

        // Check game over
        if (next.hunger <= 0 || next.clean <= 0 || next.joy <= 0 || next.energy <= 0) {
          if (!gameOverRef.current) {
            gameOverRef.current = true;
            playGameOver();
            const finalScore = Math.round(scoreRef.current);
            const dur = Math.round((now - startTimeRef.current) / 1000);
            // Determine which stat caused death
            const cause: keyof Stats = next.hunger <= 0 ? "hunger" : next.clean <= 0 ? "clean" : next.joy <= 0 ? "joy" : "energy";
            setTimeout(() => {
              setGameOver(true);
              setDeathCause(cause);
              setSurvivalTime(dur);
              onGameOver(finalScore, dur);
            }, 100);
          }
        }
        return next;
      });

      // Score: +1 per second, with multiplier
      const allAbove75 = Object.values(statsRef.current).every(v => v > 75);
      const allAbove50 = Object.values(statsRef.current).every(v => v > 50);
      const mult = allAbove75 ? 2 : allAbove50 ? 1.5 : 1;
      setScore(prev => {
        const next = prev + dt * mult;
        scoreRef.current = next;
        // Milestone every 30 points
        if (Math.floor(next / 30) > lastMilestoneRef.current) {
          lastMilestoneRef.current = Math.floor(next / 30);
          playLevelUp();
        }
        return next;
      });

      if (!gameOverRef.current) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, gameOver, animal, baseDifficulty, onGameOver]);

  /* ── Danger pulse sound ── */
  const dangerIntervalRef = useRef<number | null>(null);
  useEffect(() => {
    if (dangerStats.size > 0 && !gameOverRef.current) {
      triggerShake("light");
      if (!dangerIntervalRef.current) {
        dangerIntervalRef.current = window.setInterval(() => {
          if (gameOverRef.current) return;
        playCheck();
        triggerShake("light");
      }, 2000);
      }
    } else {
      if (dangerIntervalRef.current) {
        clearInterval(dangerIntervalRef.current);
        dangerIntervalRef.current = null;
      }
    }
    return () => {
      if (dangerIntervalRef.current) clearInterval(dangerIntervalRef.current);
    };
  }, [dangerStats.size, triggerShake]);

  /* ── Perform action ── */
  const doAction = useCallback((action: ActionDef) => {
    if (gameOverRef.current || sleeping) return;
    const now = Date.now();
    if (cooldowns[action.id] && now < cooldowns[action.id]) {
      playInvalid();
      return;
    }

    // Haptic feedback
    navigator.vibrate?.(50);

    // Apply effect
    setStats(prev => action.effect(prev));
    setCooldowns(prev => ({ ...prev, [action.id]: now + action.cooldown }));

    // Sound
    if (action.id === "feed") playCapture();
    else if (action.id === "wash") playMatch();
    else if (action.id === "play") playScore();
    else playCapture();

    // Set canvas animation state
    const stateMap: Record<string, AnimalState> = { feed: "eating", wash: "washing", play: "playing", sleep: "sleeping" };
    setAnimalState(stateMap[action.id] || "idle");
    if (actionTimerRef.current) clearTimeout(actionTimerRef.current);

    // Sleep mechanic
    if (action.id === "sleep") {
      setSleeping(true);
      if (sleepTimerRef.current) clearTimeout(sleepTimerRef.current);
      sleepTimerRef.current = window.setTimeout(() => {
        setSleeping(false);
        setAnimalState("idle");
      }, 3000);
    } else {
      actionTimerRef.current = window.setTimeout(() => setAnimalState(prev => prev === "sleeping" ? "sleeping" : "idle"), 1500);
    }

    // Particles
    const id = ++particleIdRef.current;
    const x = 30 + Math.random() * 40;
    const y = 20 + Math.random() * 30;
    setParticles(prev => [...prev, { id, emoji: action.particle, x, y }]);
    setTimeout(() => setParticles(prev => prev.filter(p => p.id !== id)), 1200);
  }, [cooldowns, sleeping]);

  /* ── Cooldown ticker ── */
  useEffect(() => {
    if (phase !== "play" || gameOver) return;
    const interval = setInterval(() => setCooldowns(prev => ({ ...prev })), 100);
    return () => clearInterval(interval);
  }, [phase, gameOver]);

  /* ── Death messages ── */
  const DEATH_MESSAGES: Record<keyof Stats, string> = {
    hunger: "starved",
    clean: "got sick",
    joy: "ran away",
    energy: "collapsed from exhaustion",
  };

  /* ── Revive handler ── */
  const REVIVE_COST = 15;
  const [hasRevived, setHasRevived] = useState(false);

  const handleRevive = useCallback(async () => {
    if (!user?.id || hasRevived) return;
    if ((user.gems || 0) < REVIVE_COST) {
      toast.error("Not enough gems to revive!");
      return;
    }
    const { error } = await supabase
      .from("profiles")
      .update({ gems: (user.gems || 0) - REVIVE_COST })
      .eq("user_id", user.id);
    if (error) { toast.error("Revive failed"); return; }

    setStats({ hunger: 50, clean: 50, joy: 50, energy: 50 });
    setGameOver(false);
    setDeathCause(null);
    setHasRevived(true);
    gameOverRef.current = false;
    lastTickRef.current = performance.now();
    playLevelUp();
    toast.success("Your pet has been revived! 💖");
  }, [user?.id, user?.gems, hasRevived]);

  /* ── Restart shortcuts ── */
  const handleTryAgain = useCallback(() => {
    if (animal) {
      setHasRevived(false);
      startGame(animal);
    }
  }, [animal, startGame]);

  const handleNewAnimal = useCallback(() => {
    setHasRevived(false);
    setPhase("select");
    setGameOver(false);
    setDeathCause(null);
  }, []);

  useSpaceStart(handleTryAgain, gameOver);

  /* ── Format time ── */
  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  /* ── Shelter state ── */
   const [showShelter, setShowShelter] = useState(false);
  const [shelterResidents, setShelterResidents] = useState<{ id: string; species: string; emoji: string; name: string | null; rarity: string; reason: string; original_owner_id: string }[]>([]);
  const [visitingPet, setVisitingPet] = useState<{ id: string; species: string; emoji: string; name: string | null; rarity: string; reason: string; original_owner_id: string } | null>(null);

  const loadShelter = useCallback(async () => {
    const { data } = await supabase
      .from("zoo_residents")
      .select("*")
      .is("rescued_at", null)
      .order("arrived_at", { ascending: false })
      .limit(20);
    if (data) setShelterResidents(data as any);
  }, []);

  useEffect(() => {
    if (showShelter) loadShelter();
  }, [showShelter, loadShelter]);

  /* ── Selection screen ── */
  if (phase === "select") {
    return (
      <div className="flex flex-col items-center gap-6 py-4 px-2 max-w-md mx-auto">
        <h2 className="font-display text-xl tracking-wider text-foreground">Choose Your Animal</h2>

        <DifficultyPicker value={baseDifficulty} onChange={setBaseDifficulty} />

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full">
          {ANIMALS.map(a => {
            const locked = a.tier === "pro" && !isPro;
            return (
              <motion.button
                key={a.id}
                whileHover={{ scale: locked ? 1 : 1.04 }}
                whileTap={{ scale: locked ? 1 : 0.96 }}
                onClick={() => !locked && startGame(a)}
                className={`
                  relative flex flex-col items-center gap-1 rounded-xl border p-3 transition-all
                  ${locked
                    ? "bg-muted/20 border-border/30 opacity-60 cursor-not-allowed"
                    : "bg-card/80 border-border/50 hover:border-primary/50 hover:shadow-lg cursor-pointer"
                  }
                `}
              >
                {a.tier === "pro" && (
                  <span className="absolute top-1 right-1">
                    {locked ? <Lock className="w-3.5 h-3.5 text-muted-foreground" /> : <Crown className="w-3.5 h-3.5 text-neon-yellow" />}
                  </span>
                )}
                <div className="w-16 h-16 rounded-lg overflow-hidden">
                  <AnimalCanvas animalId={a.id} state="idle" danger={false} accessory={activeAccessory} className="w-full h-full" />
                </div>
                <span className="font-display text-xs tracking-wider text-foreground">{a.name}</span>
                <span className="text-[9px] text-muted-foreground text-center leading-tight">{a.desc}</span>
              </motion.button>
            );
          })}
        </div>

        {/* Shelter tab */}
        <div className="w-full">
          <button
            onClick={() => setShowShelter(!showShelter)}
            className="flex items-center gap-2 text-sm font-display tracking-wider text-muted-foreground hover:text-foreground transition-colors mx-auto"
          >
            <Home className="w-4 h-4" />
            {showShelter ? "Hide Shelter" : "Shelter"}
            {shelterResidents.length > 0 && !showShelter && (
              <span className="text-[9px] bg-primary/20 text-primary rounded px-1.5 py-0.5">{shelterResidents.length}</span>
            )}
          </button>

          <AnimatePresence>
            {showShelter && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden mt-3"
              >
                {shelterResidents.length === 0 ? (
                  <p className="text-center text-xs text-muted-foreground py-4">No animals in the shelter right now 🎉</p>
                ) : (
                   <div className="grid grid-cols-2 gap-2">
                    {shelterResidents.map(r => {
                      const isOwner = user?.id === r.original_owner_id;
                      return (
                        <div
                          key={r.id}
                          className={`flex items-center gap-2 rounded-xl border border-border/40 bg-card/60 p-3 transition-colors ${isOwner ? 'cursor-pointer hover:border-primary/40 hover:bg-primary/5' : ''}`}
                          onClick={() => isOwner && setVisitingPet(r)}
                        >
                          <span className="text-2xl">{r.emoji}</span>
                          <div className="flex-1 min-w-0">
                            <p className="font-display text-xs tracking-wider text-foreground truncate">
                              {r.name || r.species}
                            </p>
                            <span className={`text-[8px] font-display tracking-widest uppercase px-1.5 py-0.5 rounded ${
                              r.reason === 'seized'
                                ? 'bg-destructive/10 text-destructive'
                                : 'bg-primary/10 text-primary'
                            }`}>
                              {r.reason === 'seized' ? 'Rescued' : 'Donated'}
                            </span>
                            {isOwner && (
                              <span className="ml-1 text-lg" title="Your former pet — tap to visit!">💕</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Visit reunion overlay */}
                  <AnimatePresence>
                    {visitingPet && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
                        onClick={() => setVisitingPet(null)}
                      >
                        <motion.div
                          initial={{ scale: 0.7, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.7, opacity: 0 }}
                          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                          className="relative flex flex-col items-center gap-4 rounded-2xl border border-primary/30 bg-card p-8 shadow-xl max-w-xs mx-4"
                          onClick={e => e.stopPropagation()}
                        >
                          {/* Happy bouncing pet */}
                          <motion.span
                            className="text-6xl"
                            animate={{ y: [0, -14, 0] }}
                            transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 0.8 }}
                          >
                            {visitingPet.emoji}
                          </motion.span>

                          {/* Floating hearts */}
                          <div className="absolute top-4 left-1/2 -translate-x-1/2 flex gap-2 pointer-events-none">
                            {['❤️', '💖', '💕'].map((h, i) => (
                              <motion.span
                                key={i}
                                className="text-lg"
                                initial={{ opacity: 0, y: 0 }}
                                animate={{ opacity: [0, 1, 1, 0], y: -30 }}
                                transition={{ duration: 2, delay: i * 0.4, repeat: Infinity }}
                              >
                                {h}
                              </motion.span>
                            ))}
                          </div>

                          <p className="font-display text-sm tracking-wider text-foreground text-center">
                            <span className="text-primary font-bold">{visitingPet.name || visitingPet.species}</span>
                            {' '}recognizes you!
                          </p>
                          <p className="text-xs text-muted-foreground text-center">
                            Your pet is so happy to see you! 🥹
                          </p>

                          <motion.div
                            className="text-2xl"
                            animate={{ scale: [1, 1.2, 1] }}
                            transition={{ duration: 1.5, repeat: Infinity }}
                          >
                            🤗
                          </motion.div>

                          <button
                            onClick={() => setVisitingPet(null)}
                            className="mt-2 px-4 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-display tracking-wider hover:bg-primary/20 transition-colors"
                          >
                            Say goodbye 👋
                          </button>
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Accessory Shop */}
        {user && (
          <div className="w-full">
            <button
              onClick={() => setShowShop(!showShop)}
              className="flex items-center gap-2 text-sm font-display tracking-wider text-muted-foreground hover:text-foreground transition-colors mx-auto"
            >
              <ShoppingBag className="w-4 h-4" />
              {showShop ? "Hide" : "Accessories"}
              {activeAccessory && <span className="text-[9px] bg-primary/20 text-primary rounded px-1.5 py-0.5">Equipped</span>}
            </button>

            <AnimatePresence>
              {showShop && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden mt-2"
                >
                  {ownedAccessories.length > 0 && (
                    <div className="mb-3">
                      <p className="text-[10px] font-display tracking-widest text-muted-foreground uppercase mb-1.5 text-center">Your Accessories</p>
                      <div className="flex flex-wrap gap-1.5 justify-center">
                        {ownedAccessories.map(acc => (
                          <motion.button
                            key={acc.itemId}
                            whileTap={{ scale: 0.93 }}
                            onClick={() => handleEquipAccessory(acc.itemId, acc.accessory)}
                            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition-all ${
                              activeAccessory === acc.accessory
                                ? "bg-primary/20 border-primary/50 text-primary shadow-md"
                                : "bg-card/60 border-border/40 text-muted-foreground hover:border-border/60"
                            }`}
                          >
                            <span>{acc.icon}</span>
                            <span className="font-display tracking-wider text-[10px]">{acc.name}</span>
                            {activeAccessory === acc.accessory && <span className="text-[8px]">✓</span>}
                          </motion.button>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="text-[10px] font-display tracking-widest text-muted-foreground uppercase mb-1.5 text-center">Shop</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {shopItems.map(item => {
                      const owned = ownedAccessories.some(a => a.itemId === item.id);
                      const canAfford = (user?.gems || 0) >= item.cost;
                      const rarityColor = item.rarity === "epic" ? "text-secondary" : item.rarity === "rare" ? "text-primary" : "text-muted-foreground";
                      return (
                        <motion.button
                          key={item.id}
                          whileTap={owned ? {} : { scale: 0.95 }}
                          onClick={() => !owned && canAfford && handleBuyAccessory(item)}
                          disabled={owned || !canAfford || buyingId === item.id}
                          className={`flex items-center gap-2 rounded-lg border p-2 text-left transition-all ${
                            owned
                              ? "bg-primary/10 border-primary/30 opacity-70"
                              : canAfford
                                ? "bg-card/60 border-border/40 hover:border-primary/40 cursor-pointer"
                                : "bg-muted/10 border-border/20 opacity-50 cursor-not-allowed"
                          }`}
                        >
                          <span className="text-lg">{item.icon}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1">
                              <span className={`font-display text-[10px] tracking-wider ${rarityColor}`}>{item.name}</span>
                            </div>
                            <div className="flex items-center gap-1 text-[9px] text-muted-foreground">
                              {owned ? (
                                <span className="text-primary">Owned</span>
                              ) : (
                                <>
                                  <Diamond className="w-2.5 h-2.5" />
                                  <span>{item.cost}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    );
  }

  /* ── Play screen ── */
  const now = Date.now();

  return (
    <div className={`flex flex-col items-center gap-3 py-2 px-2 max-w-md mx-auto ${shakeClass}`}>
      {/* Header */}
      <div className="flex items-center justify-between w-full">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{animal?.emoji}</span>
          <span className="font-display text-sm tracking-wider text-foreground">{animal?.name}</span>
          <span className="text-xs text-neon-yellow tracking-wider" title={STAGE_NAMES[evolutionStage]}>
            {"★".repeat(evolutionStage + 1)}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <DifficultyBadge difficulty={difficulty} />
          <span className="font-display text-lg tracking-wider text-primary">{Math.round(score)}</span>
        </div>
      </div>

      {/* Multiplier indicator */}
      {!gameOver && (() => {
        const allAbove75 = Object.values(stats).every(v => v > 75);
        const allAbove50 = Object.values(stats).every(v => v > 50);
        const mult = allAbove75 ? "2x" : allAbove50 ? "1.5x" : "1x";
        const cls = allAbove75 ? "text-neon-green" : allAbove50 ? "text-neon-yellow" : "text-muted-foreground";
        return <span className={`text-[10px] font-display tracking-widest ${cls}`}>SCORE {mult}</span>;
      })()}

      {/* Animal display */}
      <div className={`relative w-full aspect-square max-h-[240px] rounded-2xl bg-card/60 border border-border/40 overflow-hidden ${gameOver ? "opacity-50" : ""}`}>
        <AnimalCanvas
          animalId={animal?.id || "dog"}
          state={gameOver ? "dying" : animalState}
          danger={dangerStats.size > 0}
          accessory={activeAccessory}
          evolutionStage={evolutionStage}
          mood={
            Object.values(stats).every(v => v > 75) ? "happy" :
            Object.values(stats).some(v => v < 25) ? "sad" : "neutral"
          }
          className="w-full h-full"
        />
      </div>

      {/* Game Over Overlay */}
      <AnimatePresence>
        {gameOver && deathCause && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="w-full flex flex-col items-center gap-4 rounded-2xl border border-destructive/30 bg-card/90 backdrop-blur-sm p-5"
          >
            {/* Death headline */}
            <div className="text-center">
              <h3 className="font-display text-lg tracking-wider text-destructive">
                Your {animal?.name} {DEATH_MESSAGES[deathCause]}!
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                {deathCause === "hunger" && "They needed more food to survive 🍖"}
                {deathCause === "clean" && "Poor hygiene led to illness 🛁"}
                {deathCause === "joy" && "Too bored to stick around 🎾"}
                {deathCause === "energy" && "Completely out of energy 💤"}
              </p>
            </div>

            {/* Session summary */}
            <div className="flex items-center gap-4 text-center">
              <div className="flex flex-col items-center">
                <span className="font-display text-2xl tracking-wider text-primary">{Math.round(score)}</span>
                <span className="text-[9px] text-muted-foreground uppercase tracking-widest">Score</span>
              </div>
              <div className="w-px h-8 bg-border/40" />
              <div className="flex flex-col items-center">
                <span className="font-display text-lg tracking-wider text-foreground">{formatTime(survivalTime)}</span>
                <span className="text-[9px] text-muted-foreground uppercase tracking-widest">Survived</span>
              </div>
              <div className="w-px h-8 bg-border/40" />
              <div className="flex flex-col items-center">
                <span className="font-display text-lg tracking-wider text-neon-yellow">
                  {"★".repeat(evolutionStage + 1)}
                </span>
                <span className="text-[9px] text-muted-foreground uppercase tracking-widest">{STAGE_NAMES[evolutionStage]}</span>
              </div>
            </div>

            {/* Revive prompt */}
            {!hasRevived && user && (
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={handleRevive}
                className="flex items-center gap-2 rounded-xl border border-primary/50 bg-primary/10 hover:bg-primary/20 px-5 py-2.5 font-display text-sm tracking-wider text-primary transition-all w-full justify-center"
              >
                <Heart className="w-4 h-4" />
                <span>Revive for {REVIVE_COST}</span>
                <Diamond className="w-3.5 h-3.5" />
              </motion.button>
            )}

            {/* Action buttons */}
            <div className="grid grid-cols-2 gap-2 w-full">
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={handleTryAgain}
                className="flex items-center justify-center gap-2 rounded-xl border border-border/50 bg-card/80 hover:border-primary/50 hover:bg-accent/30 py-3 px-4 font-display text-sm tracking-wider text-foreground transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                Try Again
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={handleNewAnimal}
                className="flex items-center justify-center gap-2 rounded-xl border border-border/50 bg-card/80 hover:border-primary/50 hover:bg-accent/30 py-3 px-4 font-display text-sm tracking-wider text-foreground transition-all"
              >
                <ArrowLeft className="w-4 h-4" />
                New Animal
              </motion.button>
            </div>

            <span className="text-[9px] text-muted-foreground/50 tracking-widest">PRESS SPACE TO RESTART</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ring Stats + Actions (hide when game over) */}
      {!gameOver && (
        <div className="grid grid-cols-2 gap-3 w-full">
          {STAT_META.map((sm, i) => {
            const val = stats[sm.key];
            const pct = Math.max(0, Math.min(100, val));
            const ringColor = pct < 25 ? sm.colors[0] : pct < 50 ? sm.colors[1] : sm.colors[2];
            const isDanger = dangerStats.has(sm.key);
            const action = ACTIONS[i];
            const cd = cooldowns[action.id] || 0;
            const remaining = Math.max(0, cd - now);
            const onCooldown = remaining > 0;
            const disabled = onCooldown || (sleeping && action.id !== "sleep");
            const radius = 36;
            const circumference = 2 * Math.PI * radius;
            const offset = circumference - (pct / 100) * circumference;

            return (
              <motion.button
                key={sm.key}
                whileTap={disabled ? {} : { scale: 0.93 }}
                onClick={() => !disabled && doAction(action)}
                disabled={disabled}
                className={`
                  relative flex flex-col items-center justify-center rounded-xl border py-3 px-2 transition-all
                  ${disabled
                    ? "bg-muted/20 border-border/30 cursor-not-allowed opacity-60"
                    : "bg-card/80 border-border/50 hover:border-primary/50 active:bg-accent/50 cursor-pointer"
                  }
                `}
              >
                <svg width="84" height="84" viewBox="0 0 84 84" className="drop-shadow-sm">
                  <circle cx="42" cy="42" r={radius} fill="none" stroke="hsl(230 20% 18%)" strokeWidth="7" />
                  <circle
                    cx="42" cy="42" r={radius}
                    fill="none"
                    stroke={ringColor}
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    transform="rotate(-90 42 42)"
                    className={`transition-all duration-500 ${isDanger ? "animate-pulse" : ""}`}
                    style={{ filter: `drop-shadow(0 0 4px ${ringColor})` }}
                  />
                </svg>
                <span className="absolute text-2xl" style={{ top: "calc(50% - 10px)", left: "50%", transform: "translate(-50%, -50%)" }}>
                  {sm.emoji}
                </span>
                <span className={`text-[10px] font-mono mt-1 ${isDanger ? "text-destructive font-bold" : "text-muted-foreground"}`}>
                  {Math.round(pct)}%
                </span>
                {onCooldown && (
                  <span className="absolute bottom-1 text-[8px] text-muted-foreground font-mono">
                    {(remaining / 1000).toFixed(1)}s
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Sleeping indicator */}
      {sleeping && !gameOver && (
        <motion.p
          className="text-xs text-muted-foreground font-display tracking-wider"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        >
          Sleeping... stats still decaying!
        </motion.p>
      )}
    </div>
  );
}
