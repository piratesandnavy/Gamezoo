import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById, RARITY_CONFIG, type Rarity } from '@/lib/pixel-animals';
import type { PetSummary } from './useHomePet';

interface HabitatCarouselProps {
  pets: PetSummary[];
  activePetId: string | undefined;
  onSelect: (id: string) => void;
}

/**
 * Horizontal carousel of all the user's pets ("Habitat").
 * The active pet is highlighted; tapping a resting pet swaps it in.
 * Hidden when the user has only one pet to keep the widget tidy.
 */
export default function HabitatCarousel({ pets, activePetId, onSelect }: HabitatCarouselProps) {
  // Hide the carousel until the user has a real menagerie (2+ pets)
  if (pets.length < 2) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-display tracking-widest text-muted-foreground uppercase">
          Habitat ({pets.length})
        </p>
        <p className="text-[9px] font-display tracking-widest text-muted-foreground/60 uppercase">
          Tap to swap
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1">
        {pets.map((p) => {
          const isActive = p.id === activePetId;
          const sprite = getAnimalById(p.species);
          const rarityKey = (p.rarity as Rarity) in RARITY_CONFIG ? (p.rarity as Rarity) : 'common';
          const config = RARITY_CONFIG[rarityKey];
          const isAway = !!(p.seizedAt || p.donatedAt);

          return (
            <motion.button
              key={p.id}
              whileTap={{ scale: 0.94 }}
              onClick={() => !isActive && !isAway && onSelect(p.id)}
              disabled={isActive || isAway}
              className={`relative shrink-0 rounded-xl border-2 p-2 flex flex-col items-center justify-center gap-1 transition-all ${
                isActive
                  ? 'cursor-default scale-105'
                  : isAway
                    ? 'opacity-40 cursor-not-allowed'
                    : 'opacity-70 hover:opacity-100 hover:scale-105 cursor-pointer'
              }`}
              style={{
                width: 72,
                height: 88,
                background: isActive
                  ? `linear-gradient(145deg, ${config.bgFrom}, ${config.bgTo})`
                  : 'hsl(var(--muted) / 0.2)',
                borderColor: isActive ? config.borderColor : 'hsl(var(--border) / 0.4)',
                boxShadow: isActive ? `0 0 16px ${config.glowColor}` : 'none',
              }}
              title={p.name || p.species}
            >
              {/* Sprite or emoji fallback */}
              <div className="flex items-center justify-center" style={{ height: 44 }}>
                {sprite ? (
                  <PixelAnimal sprite={sprite} scale={1.4} staticOnly />
                ) : (
                  <span className="text-3xl">{p.emoji}</span>
                )}
              </div>
              <span
                className="text-[9px] font-display tracking-wider truncate max-w-full"
                style={{ color: isActive ? config.textColor : 'hsl(var(--muted-foreground))' }}
              >
                {p.name || p.species.slice(0, 6)}
              </span>

              {/* Active dot */}
              {isActive && (
                <span
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full animate-pulse"
                  style={{ background: config.color, boxShadow: `0 0 6px ${config.color}` }}
                />
              )}

              {/* Away badge */}
              {isAway && (
                <span className="absolute top-1 right-1 text-[8px] font-display tracking-wider text-destructive uppercase">
                  Zoo
                </span>
              )}
            </motion.button>
          );
        })}

        {/* Awaken slot teaser (Phase 2 will wire this up) */}
        <div
          className="shrink-0 rounded-xl border-2 border-dashed border-muted-foreground/20 flex flex-col items-center justify-center gap-1 opacity-50"
          style={{ width: 72, height: 88 }}
          title="Awaken a collectible — coming soon"
        >
          <Plus className="w-5 h-5 text-muted-foreground/40" />
          <span className="text-[8px] font-display tracking-widest text-muted-foreground/40 uppercase text-center leading-tight">
            Awaken<br />Soon
          </span>
        </div>
      </div>
    </div>
  );
}
