import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import PetAvatar from "./PetAvatar";

interface NamingCeremonyProps {
  emoji: string;
  species: string;
  rarity: string;
  onComplete: (name: string) => void;
}

type Phase = "black" | "room" | "arrival" | "pause" | "ask" | "input" | "confirm" | "done";

export default function NamingCeremony({ emoji, species, rarity, onComplete }: NamingCeremonyProps) {
  const [phase, setPhase] = useState<Phase>("black");
  const [name, setName] = useState("");

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setPhase("room"), 500));
    timers.push(setTimeout(() => setPhase("arrival"), 2000));
    timers.push(setTimeout(() => setPhase("pause"), 3400));
    timers.push(setTimeout(() => setPhase("ask"), 5400));
    timers.push(setTimeout(() => setPhase("input"), 6200));
    return () => timers.forEach(clearTimeout);
  }, []);

  const handleConfirm = () => {
    if (!name.trim()) return;
    setPhase("confirm");
    setTimeout(() => {
      setPhase("done");
      setTimeout(() => onComplete(name.trim()), 3000);
    }, 800);
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center"
      style={{ backgroundColor: "hsl(var(--hp-bg))" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* Black phase */}
      <AnimatePresence>
        {phase === "black" && (
          <motion.div
            className="absolute inset-0 bg-black z-50"
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5 }}
          />
        )}
      </AnimatePresence>

      {/* "Someone is coming home" text */}
      <AnimatePresence>
        {(phase === "room") && (
          <motion.p
            className="absolute text-center z-40"
            style={{
              fontFamily: "'Zen Maru Gothic', serif",
              color: "hsl(var(--hp-text-soft))",
              fontSize: 18,
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1 }}
          >
            Someone is coming home.
          </motion.p>
        )}
      </AnimatePresence>

      {/* Pet arrival */}
      {phase !== "black" && phase !== "room" && (
        <div className="flex flex-col items-center gap-8">
          <PetAvatar
            emoji={emoji}
            species={species}
            rarity={rarity}
            mood="happy"
            arrival={phase === "arrival"}
          />

          {/* "What will you call them?" */}
          <AnimatePresence>
            {(phase === "ask" || phase === "input") && (
              <motion.p
                className="text-center"
                style={{
                  fontFamily: "'Zen Maru Gothic', serif",
                  color: "hsl(var(--hp-text-soft))",
                  fontSize: 16,
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8 }}
              >
                What will you call them?
              </motion.p>
            )}
          </AnimatePresence>

          {/* Name input */}
          <AnimatePresence>
            {phase === "input" && (
              <motion.div
                className="flex flex-col items-center gap-4 w-full max-w-xs"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value.slice(0, 16))}
                  placeholder="..."
                  autoFocus
                  className="w-full text-center text-xl py-3 px-4 rounded-2xl border-none outline-none bg-transparent"
                  style={{
                    fontFamily: "'Nunito', sans-serif",
                    color: "hsl(var(--hp-text-main))",
                    borderBottom: "1.5px solid hsl(var(--hp-border))",
                  }}
                />

                <AnimatePresence>
                  {name.trim().length > 0 && (
                    <motion.button
                      className="rounded-full py-3 px-8 text-sm font-medium"
                      style={{
                        background: "rgba(255,255,255,0.9)",
                        border: "1.5px solid hsl(var(--hp-border))",
                        color: "hsl(var(--hp-text-main))",
                        fontFamily: "'Nunito', sans-serif",
                      }}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={handleConfirm}
                    >
                      This is their name.
                    </motion.button>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Confirmation moment */}
          <AnimatePresence>
            {(phase === "confirm" || phase === "done") && (
              <motion.p
                className="text-center"
                style={{
                  fontFamily: "'Zen Maru Gothic', serif",
                  color: "hsl(var(--hp-text-main))",
                  fontSize: 18,
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1 }}
              >
                {name.trim()} is ready to come home.
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}
