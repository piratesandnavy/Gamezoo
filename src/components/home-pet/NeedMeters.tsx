import { motion } from "framer-motion";
import type { PetNeeds, NeedKey } from "@/hooks/use-home-pet";

const NEEDS_CONFIG: { key: NeedKey; icon: string; label: string }[] = [
  { key: "nourishment", icon: "🍓", label: "Nourishment" },
  { key: "happiness", icon: "💛", label: "Happiness" },
  { key: "cleanliness", icon: "🫧", label: "Cleanliness" },
  { key: "rest", icon: "🌙", label: "Rest" },
];

interface NeedMetersProps {
  needs: PetNeeds;
}

function NeedDots({ value, needKey }: { value: number; needKey: NeedKey }) {
  const filled = Math.ceil(value / 20);
  const isLow = value <= 40 && value > 20;
  const isCritical = value <= 20;

  return (
    <div className="flex gap-1.5">
      {Array.from({ length: 5 }).map((_, i) => {
        const isFilled = i < filled;
        const isLastFilled = i === filled - 1;
        const shouldPulse = isCritical || (isLow && isLastFilled);

        return (
          <motion.div
            key={i}
            className="rounded-full"
            style={{
              width: 10,
              height: 10,
              border: isFilled ? "none" : "1.5px solid hsl(var(--hp-border))",
              backgroundColor: isFilled
                ? isCritical || isLow
                  ? "hsl(var(--hp-meter-low))"
                  : "hsl(var(--hp-meter-full))"
                : "transparent",
              boxShadow: isFilled && value > 80
                ? "0 0 6px hsl(var(--hp-meter-full) / 0.6)"
                : "none",
            }}
            animate={
              shouldPulse
                ? { scale: [1, 1.3, 1], opacity: [1, 0.7, 1] }
                : {}
            }
            transition={
              shouldPulse
                ? { duration: 2, ease: "easeInOut", repeat: Infinity }
                : {}
            }
          />
        );
      })}
    </div>
  );
}

export default function NeedMeters({ needs }: NeedMetersProps) {
  return (
    <div className="grid grid-cols-2 gap-3 max-w-[200px] mx-auto">
      {NEEDS_CONFIG.map(({ key, icon }) => (
        <div key={key} className="flex items-center gap-2">
          <span className="text-sm">{icon}</span>
          <NeedDots value={needs[key]} needKey={key} />
        </div>
      ))}
    </div>
  );
}
