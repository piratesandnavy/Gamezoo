import { motion, AnimatePresence } from "framer-motion";
import type { ZooEventId } from "@/lib/zoo-keeper/zoo-config";

import PixelIcon, { EVENT_ICON } from "./PixelIcon";

interface Props {
  active: { id: ZooEventId; emoji: string; label: string } | null;
  onTap: () => void;
}

/**
 * Fullscreen ambient overlay for the currently active zoo event.
 * Different events get different visual treatments.
 */
export default function ZooEvents({ active, onTap }: Props) {
  if (!active) return null;

  return (
    <AnimatePresence>
      <motion.div
        key={active.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 pointer-events-none z-20"
      >
        {/* Festival */}
        {active.id === "festival" && (
          <div className="absolute inset-0 overflow-hidden">
            {Array.from({ length: 24 }).map((_, i) => (
              <motion.div
                key={i}
                className="absolute top-0 text-2xl"
                style={{ left: `${(i * 47) % 100}%` }}
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: 800, opacity: [0, 1, 0], rotate: 360 }}
                transition={{ duration: 4 + (i % 3), repeat: Infinity, delay: i * 0.2 }}
                aria-hidden
              >
                {i % 4 === 3 ? <PixelIcon id="spark" size={14} /> : <PixelIcon id="confetti" size={12} style={{ transform: `rotate(${i * 40}deg)` }} />}
              </motion.div>
            ))}
          </div>
        )}

        {/* Rain */}
        {active.id === "rain" && (
          <div className="absolute inset-0 overflow-hidden">
            {Array.from({ length: 30 }).map((_, i) => (
              <motion.div
                key={i}
                className="absolute top-0 text-base text-primary/60"
                style={{ left: `${(i * 31 + 3) % 100}%` }}
                initial={{ y: -20, opacity: 0.7 }}
                animate={{ y: 900 }}
                transition={{ duration: 0.8 + (i % 4) * 0.1, repeat: Infinity, delay: (i % 6) * 0.15 }}
                aria-hidden
              >
                <PixelIcon id="drop" size={8} />
              </motion.div>
            ))}
          </div>
        )}

        {/* Butterflies */}
        {active.id === "butterflies" && (
          <div className="absolute inset-0">
            {Array.from({ length: 8 }).map((_, i) => (
              <motion.div
                key={i}
                className="absolute text-2xl"
                initial={{ x: `${(i * 13) % 100}%`, y: `${30 + (i * 7) % 40}%` }}
                animate={{
                  x: [`${(i * 13) % 100}%`, `${(i * 23) % 100}%`, `${(i * 13) % 100}%`],
                  y: [`${30 + (i * 7) % 40}%`, `${20 + (i * 11) % 50}%`, `${30 + (i * 7) % 40}%`],
                }}
                transition={{ duration: 6 + i, repeat: Infinity }}
                aria-hidden
              >
                <PixelIcon id="fly" size={20} />
              </motion.div>
            ))}
          </div>
        )}

        {/* Shooting star — tappable */}
        {active.id === "shooting_star" && (
          <motion.button
            type="button"
            onClick={onTap}
            className="absolute pointer-events-auto text-5xl"
            initial={{ x: "-10%", y: "10%", opacity: 0 }}
            animate={{ x: "110%", y: "60%", opacity: [0, 1, 1, 0] }}
            transition={{ duration: 2 }}
            aria-label="Catch the shooting star"
            style={{ filter: "drop-shadow(0 0 16px hsl(45 100% 70%))" }}
          >
            <PixelIcon id="star" size={40} />
          </motion.button>
        )}

        {/* Visitor truck */}
        {active.id === "visitor" && (
          <motion.div
            className="absolute bottom-[20%] text-5xl"
            initial={{ x: "-15%" }}
            animate={{ x: "60%" }}
            transition={{ duration: 4 }}
            aria-hidden
          >
            <PixelIcon id="truck" size={56} />
          </motion.div>
        )}

        {/* Birthday banner */}
        {active.id === "birthday" && (
          <div className="absolute top-12 left-1/2 -translate-x-1/2 text-3xl">
            <motion.div
              animate={{ y: [0, -6, 0] }}
              transition={{ duration: 1.4, repeat: Infinity }}
              aria-hidden
            >
              <PixelIcon id="cake" size={40} />
            </motion.div>
          </div>
        )}

        {/* Label chip */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-background/80 border border-border text-sm font-medium backdrop-blur-md"
        >
          <span className="inline-flex items-center gap-1.5"><PixelIcon id={EVENT_ICON[active.id]} size={16} /> {active.label}</span>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
