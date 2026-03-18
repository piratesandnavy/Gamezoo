import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { isTeslaBrowser } from "@/hooks/use-tesla-input";

interface ControlHintProps {
  /** e.g. "← → to move · SPACE to shoot" */
  controls: string;
  /** Tesla-specific hint override */
  teslaControls?: string;
  /** How long to show before fading (ms). Default 4000 */
  duration?: number;
}

/**
 * Overlay that shows animated control hints, then fades out.
 * Automatically shows Tesla-specific hints when in Tesla browser.
 */
export default function ControlHint({ controls, teslaControls, duration = 4000 }: ControlHintProps) {
  const [visible, setVisible] = useState(true);
  const displayText = teslaControls && isTeslaBrowser() ? teslaControls : controls;

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), duration);
    return () => clearTimeout(timer);
  }, [duration]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.4 }}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none"
        >
          <div className="rounded-lg bg-background/80 backdrop-blur-sm border border-primary/20 px-4 py-2 shadow-lg">
            <p className="font-display text-[11px] tracking-widest text-primary/80 text-center whitespace-nowrap">
              {displayText}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
