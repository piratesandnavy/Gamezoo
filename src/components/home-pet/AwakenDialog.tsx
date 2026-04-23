import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Gem, Loader2, Lock } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById, RARITY_CONFIG, type Rarity } from '@/lib/pixel-animals';
import { getSpeciesConfig } from './species-config';
import { useToast } from '@/hooks/use-toast';
import type { Collectible } from '@/lib/auth-context';
import CardSourcesPanel from './CardSourcesPanel';

const RARITY_COSTS: Record<string, number> = {
  common: 50,
  uncommon: 100,
  rare: 250,
  epic: 500,
  legendary: 1000,
};

interface AwakenDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  collectibles: Collectible[];
  awakenedCollectibleIds: Set<string>;
  slotLimit: number;
  petCount: number;
  userGems: number;
  tier: string;
  onAwaken: (collectibleId: string) => Promise<{ ok: boolean; error?: string }>;
}

export default function AwakenDialog({
  open, onOpenChange, collectibles, awakenedCollectibleIds,
  slotLimit, petCount, userGems, tier, onAwaken,
}: AwakenDialogProps) {
  const { toast } = useToast();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const unawakened = useMemo(
    () => collectibles.filter(c => !awakenedCollectibleIds.has(c.id)),
    [collectibles, awakenedCollectibleIds],
  );

  const slotsAvailable = slotLimit === Infinity ? Infinity : slotLimit - petCount;
  const slotLabel = slotLimit === Infinity ? `${petCount} / ∞` : `${petCount} / ${slotLimit}`;

  const handleAwaken = async (c: Collectible) => {
    setPendingId(c.id);
    const res = await onAwaken(c.id);
    setPendingId(null);
    if (res.ok) {
      toast({ title: '✨ Awakened!', description: `${c.name} has joined your habitat. Tap to make them active.` });
      onOpenChange(false);
    } else {
      toast({ title: "Couldn't awaken", description: res.error, variant: 'destructive' });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto scrollbar-hide">
        <DialogHeader>
          <DialogTitle className="font-display tracking-widest text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" /> Awaken Collectible
          </DialogTitle>
        </DialogHeader>

        {/* Header stats */}
        <div className="flex items-center justify-between text-[10px] font-display tracking-widest uppercase border border-border/40 rounded-lg px-3 py-2 bg-muted/20">
          <span className="text-muted-foreground">
            Slots <span className="text-foreground font-bold">{slotLabel}</span>
          </span>
          <span className="text-muted-foreground flex items-center gap-1">
            <Gem className="w-3 h-3 text-primary" />
            <span className="text-foreground font-bold">{userGems}</span>
          </span>
        </div>

        {unawakened.length === 0 ? (
          <div className="space-y-3 py-2">
            <div className="text-center space-y-1">
              <p className="text-3xl">🥚</p>
              <p className="text-xs text-muted-foreground font-display tracking-wider">
                No fresh cards to awaken.
              </p>
              <p className="text-[10px] text-muted-foreground/60 font-display tracking-wider">
                Each card births ONE pet, forever. Find more below:
              </p>
            </div>
            <CardSourcesPanel compact />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {unawakened.map((c) => {
              const parts = c.gameId.split('-');
              const animalName = parts[parts.length - 1];
              const sprite = getAnimalById(animalName);
              const rarityKey = (c.rarity as Rarity) in RARITY_CONFIG ? (c.rarity as Rarity) : 'common';
              const config = RARITY_CONFIG[rarityKey];
              const cost = RARITY_COSTS[c.rarity] ?? 50;
              const canAfford = userGems >= cost;
              const hasSlot = slotsAvailable > 0;
              const isPending = pendingId === c.id;
              const disabled = !canAfford || !hasSlot || isPending || pendingId !== null;
              const reason = !hasSlot
                ? (tier === 'free' ? 'Slots full — upgrade to Pro' : tier === 'pro' ? 'Slots full — upgrade to Ultra' : 'Slots full')
                : !canAfford
                  ? `Need ${cost - userGems} more gems`
                  : null;

              return (
                <motion.div
                  key={c.id}
                  whileHover={!disabled ? { scale: 1.02 } : {}}
                  className="rounded-xl border-2 p-3 flex flex-col items-center gap-2 relative"
                  style={{
                    background: `linear-gradient(145deg, ${config.bgFrom}, ${config.bgTo})`,
                    borderColor: config.borderColor,
                    boxShadow: !disabled ? `0 0 12px ${config.glowColor}` : 'none',
                    opacity: disabled && !isPending ? 0.5 : 1,
                  }}
                >
                  <div className="flex items-center justify-center" style={{ height: 56 }}>
                    {sprite ? (
                      <PixelAnimal sprite={sprite} scale={1.6} staticOnly />
                    ) : (
                      <span className="text-4xl">{getSpeciesConfig(animalName).emoji}</span>
                    )}
                  </div>
                  <p
                    className="text-[10px] font-display tracking-wider text-center truncate max-w-full"
                    style={{ color: config.textColor }}
                  >
                    {c.name}
                  </p>
                  <span
                    className="text-[8px] font-display tracking-widest uppercase px-2 py-0.5 rounded-full"
                    style={{ background: `${config.color}33`, color: config.color }}
                  >
                    {config.label}
                  </span>
                  <Button
                    size="sm"
                    disabled={disabled}
                    onClick={() => handleAwaken(c)}
                    className="w-full h-7 text-[10px] font-display tracking-wider gap-1"
                    title={reason || undefined}
                  >
                    {isPending ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <>
                        <Gem className="w-3 h-3" />
                        {cost}
                      </>
                    )}
                  </Button>
                  {reason && (
                    <p className="text-[8px] text-muted-foreground/70 font-display tracking-wider text-center leading-tight">
                      {reason}
                    </p>
                  )}
                </motion.div>
              );
            })}
          </div>
        )}

        <p className="text-[9px] text-muted-foreground/60 font-display tracking-widest uppercase text-center pt-2">
          Awakened pets join as resting · Tap to activate
        </p>
      </DialogContent>
    </Dialog>
  );
}
