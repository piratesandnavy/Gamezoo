import { motion, AnimatePresence } from "framer-motion";
import { useState, useCallback } from "react";
import type { CareAction, MoodState } from "@/hooks/use-home-pet";
import {
  playHealingBloop,
  playHealingBubble,
  playHealingXylophone,
  playHealingSingingBowl,
} from "@/lib/game-sounds";

const SPECIES_FOODS: Record<string, string> = {
  cat: "🐟", fox: "🫐", penguin: "🐟", otter: "🦪", panda: "🎋",
  rabbit: "🥕", dragon: "🔮", deer: "🌿", default: "🍎",
};

const SPECIES_TOYS: Record<string, string> = {
  cat: "🧶", fox: "🪀", penguin: "🎣", otter: "🪨", panda: "🎍",
  rabbit: "🥕", dragon: "🔮", deer: "🌸", default: "🎾",
};

interface CareButtonsProps {
  species: string;
  mood: MoodState;
  onAction: (action: CareAction) => Promise<void>;
  canDoAction: (action: CareAction) => boolean;
  interacting: CareAction | null;
  onInteractionComplete: () => void;
}

const ACTIONS: { action: CareAction; icon: string; label: string }[] = [
  { action: "feed", icon: "🍓", label: "Feed" },
  { action: "bathe", icon: "🫧", label: "Bathe" },
  { action: "play", icon: "🎀", label: "Play" },
  { action: "rest", icon: "🌙", label: "Rest" },
];

export default function CareButtons({
  species,
  mood,
  onAction,
  canDoAction,
  interacting,
  onInteractionComplete,
}: CareButtonsProps) {
  const [particles, setParticles] = useState<{ id: number; emoji: string; x: number; y: number }[]>([]);
  const [particleId, setParticleId] = useState(0);

  const spawnParticle = useCallback((emoji: string, count = 3) => {
    const newParticles = Array.from({ length: count }).map((_, i) => ({
      id: particleId + i,
      emoji,
      x: 50 + (Math.random() - 0.5) * 60,
      y: 30 + Math.random() * 20,
    }));
    setParticleId((p) => p + count);
    setParticles((prev) => [...prev, ...newParticles]);
    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !newParticles.find((np) => np.id === p.id)));
    }, 1500);
  }, [particleId]);

  const handleAction = useCallback(async (action: CareAction) => {
    if (interacting || !canDoAction(action)) return;

    // Play sound
    switch (action) {
      case "feed": playHealingBloop(); break;
      case "bathe": playHealingBubble(); break;
      case "play": playHealingXylophone(); break;
      case "rest": playHealingSingingBowl(); break;
    }

    // Haptic
    navigator?.vibrate?.(20);

    await onAction(action);

    // Particles
    switch (action) {
      case "feed":
        spawnParticle(SPECIES_FOODS[species] || SPECIES_FOODS.default);
        setTimeout(() => spawnParticle("♡", 1), 600);
        break;
      case "bathe":
        spawnParticle("🫧", 4);
        setTimeout(() => spawnParticle("✨", 2), 800);
        break;
      case "play":
        spawnParticle(SPECIES_TOYS[species] || SPECIES_TOYS.default, 1);
        break;
      case "rest":
        spawnParticle("💤", 2);
        break;
    }

    // Quiet pause of 1.5s after animation
    setTimeout(onInteractionComplete, action === "rest" ? 12000 : 2500);
  }, [interacting, canDoAction, onAction, species, spawnParticle, onInteractionComplete]);

  return (
    <div className="relative">
      {/* Floating particles */}
      <AnimatePresence>
        {particles.map((p) => (
          <motion.div
            key={p.id}
            className="absolute pointer-events-none text-xl z-20"
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            initial={{ opacity: 1, y: 0, scale: 1 }}
            animate={{ opacity: 0, y: -50, scale: 1.3 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2, ease: "easeOut" }}
          >
            {p.emoji}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Buttons */}
      <div className="grid grid-cols-2 gap-3 px-4">
        {ACTIONS.map(({ action, icon, label }) => {
          const available = canDoAction(action);
          const isResting = interacting === "rest" && action !== "rest";
          const disabled = !available || !!interacting || isResting;

          return (
            <motion.button
              key={action}
              className="relative flex items-center justify-center gap-2 rounded-full py-3.5 px-4 text-sm font-medium transition-colors"
              style={{
                background: "rgba(255,255,255,0.9)",
                border: "1.5px solid hsl(var(--hp-border))",
                color: "hsl(var(--hp-text-main))",
                opacity: disabled ? 0.4 : isResting ? 0.3 : 1,
              }}
              whileTap={disabled ? {} : { scale: 0.97 }}
              onClick={() => handleAction(action)}
              disabled={disabled}
            >
              <span className="text-base">{icon}</span>
              <span>{label}</span>
              {!available && (
                <span className="text-xs ml-1">🌙</span>
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
