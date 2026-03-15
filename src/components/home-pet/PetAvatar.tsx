import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState, useRef } from "react";
import type { MoodState, CareAction } from "@/hooks/use-home-pet";

const SPECIES_GLOW: Record<string, string> = {
  cat: "rgba(232,165,152,0.3)",
  fox: "rgba(217,119,6,0.25)",
  penguin: "rgba(96,165,250,0.25)",
  otter: "rgba(143,170,139,0.3)",
  dragon: "rgba(124,58,237,0.3)",
  rabbit: "rgba(244,166,205,0.25)",
  deer: "rgba(212,175,86,0.25)",
  panda: "rgba(143,170,139,0.25)",
};

const MOOD_EXPRESSION: Record<MoodState, string | null> = {
  thriving: "✨",
  happy: null,
  wistful: "🌙",
  wanting: null,
  withdrawn: "🌧️",
  collectible: "💤",
};

const WANTING_EXPRESSIONS: Record<string, string> = {
  nourishment: "🍓",
  happiness: "🎀",
  cleanliness: "🫧",
  rest: "🌙",
};

interface PetAvatarProps {
  emoji: string;
  species: string;
  rarity: string;
  mood: MoodState;
  lowestNeed?: string;
  interacting?: CareAction | null;
  arrival?: boolean;
}

export default function PetAvatar({
  emoji,
  species,
  rarity,
  mood,
  lowestNeed,
  interacting,
  arrival,
}: PetAvatarProps) {
  const [blinking, setBlinking] = useState(false);
  const blinkTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Blink system: every 4-8s
  useEffect(() => {
    const scheduleBlink = () => {
      const delay = 4000 + Math.random() * 4000;
      blinkTimeout.current = setTimeout(() => {
        setBlinking(true);
        setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 120);
      }, delay);
    };
    scheduleBlink();
    return () => {
      if (blinkTimeout.current) clearTimeout(blinkTimeout.current);
    };
  }, []);

  const glow = SPECIES_GLOW[species] || "rgba(232,165,152,0.3)";
  const breatheDuration = mood === "withdrawn" ? 5 : interacting === "rest" ? 6 : 3.5;

  let expression = MOOD_EXPRESSION[mood];
  if (mood === "wanting" && lowestNeed) {
    expression = WANTING_EXPRESSIONS[lowestNeed] || "🍓";
  }
  // 70% of time thriving shows no expression
  if (mood === "thriving" && Math.random() > 0.3) {
    expression = null;
  }

  const isLegendary = rarity === "legendary";

  return (
    <div className="relative flex items-center justify-center">
      {/* Habitat frame */}
      <motion.div
        className="relative rounded-full flex items-center justify-center"
        style={{
          width: 220,
          height: 220,
          border: "2.5px solid rgba(255,255,255,0.85)",
          boxShadow: `0 8px 48px ${glow}`,
          background: `radial-gradient(circle, ${glow} 0%, transparent 70%)`,
        }}
        initial={arrival ? { opacity: 0 } : { opacity: 1 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.5 }}
      >
        {/* Legendary shimmer */}
        {isLegendary && (
          <div
            className="absolute inset-0 rounded-full pointer-events-none"
            style={{
              background: "conic-gradient(from 0deg, transparent, rgba(124,58,237,0.15), transparent, rgba(124,58,237,0.1), transparent)",
              animation: "spin 8s linear infinite",
            }}
          />
        )}

        {/* Pet emoji with breathing */}
        <motion.div
          animate={
            arrival
              ? { y: [100, -12, 0], opacity: [0, 1, 1], scaleY: [1, 1, 0.92, 1] }
              : { scale: [1, 1.025, 1] }
          }
          transition={
            arrival
              ? { duration: 1.4, ease: "easeOut" }
              : { duration: breatheDuration, ease: "easeInOut", repeat: Infinity }
          }
          className="relative select-none"
          style={{ fontSize: 96, lineHeight: 1 }}
        >
          {/* Blink overlay */}
          <AnimatePresence>
            {blinking && (
              <motion.div
                className="absolute inset-0 flex items-center justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.06 }}
                style={{ fontSize: 96 }}
              >
                <span style={{ filter: "brightness(0.8)", transform: "scaleY(0.15)" }}>
                  {emoji}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
          {emoji}
        </motion.div>
      </motion.div>

      {/* Expression bubble */}
      <AnimatePresence>
        {expression && (
          <motion.div
            className="absolute -top-2 right-2 rounded-full px-2 py-1"
            style={{
              background: "rgba(255,255,255,0.9)",
              boxShadow: "0 2px 8px rgba(139,90,60,0.1)",
              fontSize: 20,
            }}
            initial={{ opacity: 0, scale: 0.5, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.5 }}
            transition={{ duration: 0.4 }}
          >
            {expression}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
