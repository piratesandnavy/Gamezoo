import { motion } from "framer-motion";
import type { ZooAnimalRuntime } from "@/lib/zoo-keeper/animal-ai";
import { NEEDS } from "@/lib/zoo-keeper/zoo-config";
import { cn } from "@/lib/utils";
import PixelAnimal from "@/components/collectibles/PixelAnimal";
import { getAnimalById } from "@/lib/pixel-animals";
import PixelIcon, { NEED_ICON } from "./PixelIcon";

interface Props {
  animal: ZooAnimalRuntime;
  /** Total path width in px (used to translate normalized x → screen x). */
  pathWidth: number;
  /** Y baseline for the path (px). */
  baselineY: number;
  onTap: (a: ZooAnimalRuntime, screenX: number, screenY: number) => void;
}

const RARITY_AURA: Record<string, string> = {
  common:    "drop-shadow(0 0 2px hsl(var(--muted)))",
  uncommon:  "drop-shadow(0 0 6px hsl(150 70% 50% / 0.7))",
  rare:      "drop-shadow(0 0 8px hsl(220 80% 60% / 0.7))",
  epic:      "drop-shadow(0 0 10px hsl(280 80% 60% / 0.8))",
  legendary: "drop-shadow(0 0 14px hsl(45 100% 60% / 0.9))",
};

export default function ZooAnimal({ animal, pathWidth, baselineY, onTap }: Props) {
  const screenX = animal.x * pathWidth;
  const bobY = Math.sin(animal.bob) * (animal.state === "react" ? 6 : 2);
  const screenY = baselineY + bobY;
  const need = animal.need ? NEEDS[animal.need] : null;
  const reacting = animal.state === "react";
  const leaving = animal.state === "leaving";
  const sprite = getAnimalById(animal.speciesId) ?? getAnimalById(animal.exhibit?.speciesId ?? "");
  const scale = typeof window !== "undefined" && window.innerWidth >= 768 ? 1.5 : 1.25;

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onTap(animal, e.clientX, e.clientY);
      }}
      className={cn(
        "absolute select-none touch-none cursor-pointer",
        "transition-opacity",
        leaving && "opacity-60",
      )}
      style={{
        left: screenX,
        top: screenY,
        transform: `translate(-50%, -100%) scaleX(${animal.facing})`,
        filter: RARITY_AURA[animal.rarity] ?? RARITY_AURA.common,
      }}
      aria-label={animal.exhibit ? `${animal.exhibit.name}, exhibit by ${animal.exhibit.ownerName}` : `${animal.speciesId} (${animal.rarity})`}
    >
      <motion.div
        animate={reacting ? { scale: [1, 1.25, 1] } : { scale: 1 }}
        transition={{ duration: 0.6 }}
        className="text-5xl leading-none"
      >
        {sprite ? <PixelAnimal sprite={sprite} scale={scale} staticOnly /> : <span aria-hidden>{animal.emoji}</span>}
      </motion.div>

      {animal.exhibit && (
        <div
          className="absolute -top-6 left-1/2 whitespace-nowrap rounded-full border border-primary/60 bg-background/80 px-1.5 py-0.5 font-display text-[8px] tracking-widest text-primary backdrop-blur-sm"
          style={{ transform: `translateX(-50%) scaleX(${animal.facing})` }}
        >
          🎟️ {animal.exhibit.name.toUpperCase()}
        </div>
      )}

      {/* Need bubble */}
      {need && !reacting && !leaving && (
        <motion.div
          initial={{ y: -5, opacity: 0 }}
          animate={{ y: [-5, -15, -10], opacity: 1 }}
          transition={{ duration: 1.6, repeat: Infinity, repeatType: "reverse" }}
          className="absolute -top-8 left-1/2 -translate-x-1/2 text-2xl"
          style={{ transform: `translateX(-50%) scaleX(${animal.facing})` }}
        >
          <span
            className="inline-flex bg-background/80 border border-border rounded-full px-1.5 py-0.5 backdrop-blur-sm shadow"
            aria-hidden
          >
            <PixelIcon id={NEED_ICON[animal.need!]} size={20} />
          </span>
        </motion.div>
      )}

      {/* Walking dust for leaving animals */}
      {leaving && (
        <motion.div
          className="absolute -bottom-1 left-1/2 -translate-x-1/2 text-xs opacity-60"
          animate={{ x: [-4, 4, -4] }}
          transition={{ duration: 0.6, repeat: Infinity }}
          aria-hidden
        >
          <PixelIcon id="confetti" size={8} />
        </motion.div>
      )}
    </button>
  );
}
