import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import PixelIcon, { NEED_ICON } from "./PixelIcon";
import type { NeedKey } from "@/lib/zoo-keeper/zoo-config";

interface Props {
  /** Screen-space anchor (px). */
  x: number;
  y: number;
  /** Highlight this action (matches the active need bubble). */
  highlight: NeedKey | null;
  onAction: (action: NeedKey | "special" | "take_home") => void;
  onClose: () => void;
}

const ACTIONS: { id: NeedKey | "special" | "take_home"; emoji: string; label: string; angle: number }[] = [
  { id: "feed",      emoji: "🍖", label: "Feed",  angle: -90 },
  { id: "wash",      emoji: "🛁", label: "Wash",  angle: -30 },
  { id: "play",      emoji: "🎾", label: "Play",  angle: 30  },
  { id: "sleep",     emoji: "💤", label: "Sleep", angle: 90  },
  { id: "special",   emoji: "✨", label: "Spark", angle: 150 },
  { id: "take_home", emoji: "🏠", label: "Home",  angle: 210 },
];

const RADIUS = 70;

export default function RadialActionMenu({ x, y, highlight, onAction, onClose }: Props) {
  return (
    <>
      {/* backdrop catcher */}
      <motion.div
        className="fixed inset-0 z-40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <div
        className="fixed z-50 pointer-events-none"
        style={{ left: x, top: y }}
      >
        {ACTIONS.map((a, i) => {
          const rad = (a.angle * Math.PI) / 180;
          const dx = Math.cos(rad) * RADIUS;
          const dy = Math.sin(rad) * RADIUS;
          const isHi = highlight === a.id;
          return (
            <motion.button
              key={a.id}
              type="button"
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
              animate={{ x: dx, y: dy, opacity: 1, scale: 1 }}
              exit={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
              transition={{ delay: i * 0.025, type: "spring", stiffness: 320, damping: 22 }}
              onClick={(e) => { e.stopPropagation(); onAction(a.id); }}
              className={cn(
                "pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2",
                "h-12 w-12 rounded-full text-2xl flex items-center justify-center",
                "border-2 backdrop-blur-md transition-shadow",
                isHi
                  ? "bg-primary/30 border-primary shadow-[0_0_24px_hsl(var(--primary)/0.7)] animate-pulse"
                  : "bg-background/70 border-border shadow-lg hover:scale-110",
              )}
              aria-label={a.label}
            >
              <PixelIcon id={NEED_ICON[a.id]} size={26} />
            </motion.button>
          );
        })}
      </div>
    </>
  );
}
