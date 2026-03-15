import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useHomePet, type NeedKey } from "@/hooks/use-home-pet";
import { useAuth } from "@/lib/auth-context";
import PetRoom from "@/components/home-pet/PetRoom";
import PetAvatar from "@/components/home-pet/PetAvatar";
import NeedMeters from "@/components/home-pet/NeedMeters";
import CareButtons from "@/components/home-pet/CareButtons";
import NamingCeremony from "@/components/home-pet/NamingCeremony";
import { Home, BookOpen, LayoutGrid, PawPrint } from "lucide-react";

const DEFAULT_PETS = [
  { species: "cat", emoji: "🐱", rarity: "common" },
  { species: "fox", emoji: "🦊", rarity: "uncommon" },
  { species: "penguin", emoji: "🐧", rarity: "uncommon" },
  { species: "rabbit", emoji: "🐰", rarity: "common" },
  { species: "otter", emoji: "🦦", rarity: "rare" },
  { species: "dragon", emoji: "🐉", rarity: "legendary" },
];

type Tab = "home" | "memories" | "room" | "pet";

export default function HomePet() {
  const { user } = useAuth();
  const { pet, loading, mood, interacting, createPet, namePet, doAction, canDoAction, clearInteracting } = useHomePet();
  const [tab, setTab] = useState<Tab>("home");
  const [choosingPet, setChoosingPet] = useState(false);

  const lowestNeed = useMemo(() => {
    if (!pet) return undefined;
    const entries = Object.entries(pet.needs) as [NeedKey, number][];
    entries.sort((a, b) => a[1] - b[1]);
    return entries[0][0];
  }, [pet?.needs]);

  // Not logged in
  if (!user) {
    return (
      <div className="home-pet-theme min-h-screen flex items-center justify-center" style={{ backgroundColor: "hsl(var(--hp-bg))" }}>
        <p className="text-center" style={{ color: "hsl(var(--hp-text-soft))", fontFamily: "'Nunito', sans-serif" }}>
          Sign in to meet your companion.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="home-pet-theme min-h-screen flex items-center justify-center" style={{ backgroundColor: "hsl(var(--hp-bg))" }}>
        <motion.div
          className="w-3 h-3 rounded-full"
          style={{ backgroundColor: "hsl(var(--hp-accent-rose))" }}
          animate={{ scale: [1, 1.3, 1] }}
          transition={{ duration: 3.5, ease: "easeInOut", repeat: Infinity }}
        />
      </div>
    );
  }

  // No pet yet — choose one
  if (!pet && !choosingPet) {
    return (
      <div className="home-pet-theme min-h-screen flex flex-col items-center justify-center gap-6 p-6" style={{ backgroundColor: "hsl(var(--hp-bg))" }}>
        <p className="text-center text-lg" style={{ fontFamily: "'Zen Maru Gothic', serif", color: "hsl(var(--hp-text-main))" }}>
          Choose your companion
        </p>
        <div className="grid grid-cols-3 gap-4 max-w-sm">
          {DEFAULT_PETS.map((p) => (
            <motion.button
              key={p.species}
              className="flex flex-col items-center gap-2 p-4 rounded-3xl"
              style={{
                background: "hsl(var(--hp-surface))",
                border: "1.5px solid hsl(var(--hp-border))",
                boxShadow: "0 4px 24px rgba(139,90,60,0.08)",
              }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                createPet(p.species, p.emoji, p.rarity);
                setChoosingPet(true);
              }}
            >
              <span className="text-4xl">{p.emoji}</span>
              <span className="text-xs capitalize" style={{ color: "hsl(var(--hp-text-soft))", fontFamily: "'Nunito', sans-serif" }}>
                {p.species}
              </span>
            </motion.button>
          ))}
        </div>
      </div>
    );
  }

  // Naming ceremony
  if (pet && !pet.naming_complete) {
    return (
      <div className="home-pet-theme">
        <NamingCeremony
          emoji={pet.emoji}
          species={pet.species}
          rarity={pet.rarity}
          onComplete={namePet}
        />
      </div>
    );
  }

  if (!pet) return null;

  const TABS: { key: Tab; icon: typeof Home; label: string }[] = [
    { key: "home", icon: Home, label: "Home" },
    { key: "memories", icon: BookOpen, label: "Memories" },
    { key: "room", icon: LayoutGrid, label: "Room" },
    { key: "pet", icon: PawPrint, label: "Pet" },
  ];

  return (
    <div className="home-pet-theme min-h-screen flex flex-col" style={{ backgroundColor: "hsl(var(--hp-bg))" }}>
      {/* Pet name */}
      <div className="text-center pt-4 pb-2 relative z-20">
        <p
          className="text-lg tracking-wide"
          style={{ fontFamily: "'Zen Maru Gothic', serif", color: "hsl(var(--hp-text-main))" }}
        >
          {pet.name}
        </p>
        {pet.current_streak > 1 && (
          <p className="text-xs" style={{ color: "hsl(var(--hp-text-ghost))" }}>
            🔥 {pet.current_streak} day streak
          </p>
        )}
      </div>

      {tab === "home" && (
        <PetRoom mood={mood} dimmed={interacting === "rest"}>
          {/* Top spacer for window area */}
          <div className="flex-1 flex items-center justify-center pb-4">
            <PetAvatar
              emoji={pet.emoji}
              species={pet.species}
              rarity={pet.rarity}
              mood={mood}
              lowestNeed={lowestNeed}
              interacting={interacting}
            />
          </div>

          {/* Bottom section: meters + buttons */}
          <div className="pb-20 space-y-4">
            <NeedMeters needs={pet.needs} />
            <CareButtons
              species={pet.species}
              mood={mood}
              onAction={doAction}
              canDoAction={canDoAction}
              interacting={interacting}
              onInteractionComplete={clearInteracting}
            />
          </div>
        </PetRoom>
      )}

      {tab === "memories" && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-2">
            <p className="text-4xl">🌸</p>
            <p style={{ color: "hsl(var(--hp-text-soft))", fontFamily: "'Nunito', sans-serif" }}>
              Memories will bloom here soon.
            </p>
            <p className="text-xs" style={{ color: "hsl(var(--hp-text-ghost))" }}>
              {pet.feed_lifetime + pet.play_lifetime + pet.bathe_lifetime + pet.rest_lifetime} moments shared
            </p>
          </div>
        </div>
      )}

      {tab === "room" && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-2">
            <p className="text-4xl">🏠</p>
            <p style={{ color: "hsl(var(--hp-text-soft))", fontFamily: "'Nunito', sans-serif" }}>
              Room customization coming soon.
            </p>
          </div>
        </div>
      )}

      {tab === "pet" && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-4" style={{ fontFamily: "'Nunito', sans-serif" }}>
            <p className="text-5xl">{pet.emoji}</p>
            <div>
              <p className="text-lg font-semibold" style={{ color: "hsl(var(--hp-text-main))" }}>
                {pet.name}
              </p>
              <p className="text-sm capitalize" style={{ color: "hsl(var(--hp-text-soft))" }}>
                {pet.species} · {pet.rarity}
              </p>
            </div>
            <div className="text-xs space-y-1" style={{ color: "hsl(var(--hp-text-ghost))" }}>
              <p>Fed {pet.feed_lifetime} times · Played {pet.play_lifetime} times</p>
              <p>Bathed {pet.bathe_lifetime} times · Rested {pet.rest_lifetime} times</p>
              <p>Best streak: {pet.best_streak} days</p>
            </div>
          </div>
        </div>
      )}

      {/* Bottom tab bar */}
      <div
        className="fixed bottom-0 left-0 right-0 flex items-center justify-around py-3 z-30"
        style={{
          background: "rgba(255,255,255,0.7)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          borderTop: "1px solid hsl(var(--hp-border))",
        }}
      >
        {TABS.map(({ key, icon: Icon }) => (
          <button
            key={key}
            className="p-2 rounded-xl transition-colors"
            onClick={() => setTab(key)}
          >
            <Icon
              size={22}
              style={{
                color: tab === key ? "hsl(var(--hp-accent-rose))" : "hsl(var(--hp-text-ghost))",
                strokeWidth: tab === key ? 2.5 : 1.5,
              }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
