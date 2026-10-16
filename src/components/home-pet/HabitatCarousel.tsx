import { useState, useMemo, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Plus, Loader2, Sparkles, Diamond, AlertTriangle } from 'lucide-react';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById, RARITY_CONFIG, type Rarity } from '@/lib/pixel-animals';
import { useToast } from '@/hooks/use-toast';
import AwakenDialog from './AwakenDialog';
import PetRedemptionDialog from './PetRedemptionDialog';
import BulkRedeemDialog from './BulkRedeemDialog';
import type { PetSummary } from './useHomePet';
import type { Collectible } from '@/lib/auth-context';

interface HabitatCarouselProps {
  pets: PetSummary[];
  activePetId: string | undefined;
  onSelect: (id: string) => Promise<{ ok: boolean; error?: string }>;
  // Phase 2: awaken
  collectibles?: Collectible[];
  slotLimit?: number;
  userGems?: number;
  tier?: string;
  onAwaken?: (collectibleId: string) => Promise<{ ok: boolean; error?: string }>;
  // Rescue
  userId?: string;
  onRedeemResolved?: () => void;
  bulkRedeemFines?: (petIds: string[]) => Promise<{
    ok: boolean;
    paidAmount: number;
    redeemedIds: string[];
    failedIds: string[];
    error?: string;
  }>;
}

/**
 * Horizontal carousel of all the user's pets ("Habitat") with an
 * identity strip for the active pet, optimistic swap, and an Awaken
 * collectible entry point.
 * Hidden when the user has only one pet AND no awakenable collectibles.
 */
export default function HabitatCarousel({
  pets, activePetId, onSelect,
  collectibles = [], slotLimit = 2, userGems = 0, tier = 'free', onAwaken,
  userId, onRedeemResolved, bulkRedeemFines,
}: HabitatCarouselProps) {
  const { toast } = useToast();
  const [swappingId, setSwappingId] = useState<string | null>(null);
  const [awakenOpen, setAwakenOpen] = useState(false);
  const [redeemPetId, setRedeemPetId] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  // Collection cards elsewhere on the page can ask us to open the awaken flow
  useEffect(() => {
    const open = () => setAwakenOpen(true);
    window.addEventListener('gamezoo:open-awaken', open);
    return () => window.removeEventListener('gamezoo:open-awaken', open);
  }, []);

  const awakenedIds = useMemo(
    () => new Set(pets.map(p => p.collectibleId).filter(Boolean) as string[]),
    [pets],
  );
  // Count collectibles that haven't ever been used to birth a pet
  const unawakenedCount = useMemo(
    () => collectibles.filter(c => !awakenedIds.has(c.id)).length,
    [collectibles, awakenedIds],
  );

  const shelteredPets = pets.filter(p => p.seizedAt || p.donatedAt);
  const hasSheltered = shelteredPets.length > 0;
  const firstSheltered = shelteredPets[0];

  const slotsLeft = slotLimit === Infinity ? Infinity : Math.max(0, slotLimit - pets.length);
  const canAwaken = !!onAwaken && unawakenedCount > 0 && slotsLeft > 0 && !hasSheltered;
  const awakenReason = !onAwaken
    ? null
    : hasSheltered
      ? `Rescue ${firstSheltered.name || 'your pet'} from the shelter first`
      : unawakenedCount === 0
        ? 'Win games to earn collectibles'
        : slotsLeft === 0
          ? (tier === 'free' ? 'Slots full — upgrade to Pro' : tier === 'pro' ? 'Slots full — upgrade to Ultra' : 'Slots full')
          : null;

  // Hide the entire widget if there's only one pet and no awaken affordance
  if (pets.length < 2 && !onAwaken) return null;

  // Identity strip uses the optimistic active pet
  const active = pets.find(p => p.isActive) || pets.find(p => p.id === activePetId);
  const activeSprite = active ? getAnimalById(active.species) : undefined;
  const activeRarity = (active?.rarity as Rarity) in RARITY_CONFIG ? (active!.rarity as Rarity) : 'common';
  const activeConfig = active ? RARITY_CONFIG[activeRarity] : null;
  const activeAway = active ? !!(active.seizedAt || active.donatedAt) : false;
  const activeSpeciesName = activeSprite?.name || active?.species || '';

  const redeemPet = redeemPetId ? pets.find(p => p.id === redeemPetId) : null;

  const handleSelect = async (id: string) => {
    if (swappingId || id === activePetId) return;
    const target = pets.find(p => p.id === id);
    // Sheltered pet → open redemption dialog instead of swapping
    if (target && (target.seizedAt || target.donatedAt)) {
      setRedeemPetId(id);
      return;
    }
    setSwappingId(id);
    const res = await onSelect(id);
    setSwappingId(null);
    if (!res.ok) {
      toast({
        title: "Couldn't swap pet",
        description: res.error || 'Try again',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-3">
      {/* Active pet identity strip */}
      {active && activeConfig && pets.length >= 2 && (
        <motion.div
          key={active.id}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 rounded-xl border-2 px-3 py-2"
          style={{
            background: `linear-gradient(145deg, ${activeConfig.bgFrom}, ${activeConfig.bgTo})`,
            borderColor: activeConfig.borderColor,
            boxShadow: `0 0 14px ${activeConfig.glowColor}`,
          }}
        >
          <div className="shrink-0 flex items-center justify-center" style={{ width: 40, height: 40 }}>
            {active.stage === "dormant" ? <span className="text-2xl">🥚</span> : activeSprite ? (
              <PixelAnimal sprite={activeSprite} scale={1.2} staticOnly />
            ) : (
              <span className="text-2xl">{active.emoji}</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p
              className="text-sm font-display font-bold tracking-wider truncate"
              style={{ color: activeConfig.textColor }}
            >
              {active.stage === 'dormant' ? 'Mystery egg' : active.name || 'Unnamed'}
            </p>
            <p className="text-[9px] font-display tracking-widest uppercase truncate" style={{ color: `${activeConfig.textColor}cc` }}>
              {active.stage === 'dormant' ? 'Mystery' : activeSpeciesName} · <span style={{ color: activeConfig.color }}>{activeConfig.label}</span>
              {' · '}
              {activeAway ? (
                <span className="text-destructive">At the Zoo</span>
              ) : (
                <>Bond Lv {active.bondLevel}</>
              )}
            </p>
          </div>
        </motion.div>
      )}

      {/* Rescue banner — visible whenever any pet is sheltered */}
      {hasSheltered && firstSheltered && (() => {
        const eligibleForBulk = shelteredPets.filter(p => p.communityServiceRemaining === 0);
        const bulkTotal = eligibleForBulk.reduce((sum, p) => sum + p.seizureFine, 0);
        const showBulk = !!bulkRedeemFines && eligibleForBulk.length >= 2;
        const canAffordBulk = userGems >= bulkTotal;
        return (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 flex-wrap"
          >
            <AlertTriangle className="w-4 h-4 text-destructive shrink-0" />
            <p className="text-[10px] font-display tracking-wider text-destructive flex-1 min-w-0 truncate">
              🚨 {firstSheltered.name || firstSheltered.species} is at the shelter
              {shelteredPets.length > 1 ? ` (+${shelteredPets.length - 1} more)` : ''}
            </p>
            <button
              onClick={() => setRedeemPetId(firstSheltered.id)}
              className="text-[9px] font-display tracking-widest uppercase text-destructive bg-destructive/20 hover:bg-destructive/30 px-2 py-1 rounded transition-colors shrink-0"
            >
              Redeem
            </button>
            {showBulk && (
              <button
                onClick={() => canAffordBulk && setBulkOpen(true)}
                disabled={!canAffordBulk}
                title={canAffordBulk ? `Redeem all ${eligibleForBulk.length} pets` : `Need ${bulkTotal - userGems} more gems`}
                className={`text-[9px] font-display tracking-widest uppercase px-2 py-1 rounded transition-colors shrink-0 inline-flex items-center gap-1 ${
                  canAffordBulk
                    ? 'text-destructive bg-destructive/20 hover:bg-destructive/30'
                    : 'text-muted-foreground/60 bg-muted/30 cursor-not-allowed'
                }`}
              >
                Redeem All <Diamond className="w-2.5 h-2.5" />{bulkTotal}
              </button>
            )}
          </motion.div>
        );
      })()}

      {/* Habitat header */}
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-display tracking-widest text-muted-foreground uppercase">
          Habitat ({pets.length}{slotLimit !== Infinity ? `/${slotLimit}` : ''})
        </p>
        {pets.length >= 2 && (
          <p className="text-[9px] font-display tracking-widest text-muted-foreground/60 uppercase">
            Tap to swap
          </p>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-1 px-1">
        {pets.map((p) => {
          const isActive = p.id === activePetId || (swappingId === p.id);
          const sprite = getAnimalById(p.species);
          const rarityKey = (p.rarity as Rarity) in RARITY_CONFIG ? (p.rarity as Rarity) : 'common';
          const config = RARITY_CONFIG[rarityKey];
          const isAway = !!(p.seizedAt || p.donatedAt);
          const isSeized = !!p.seizedAt;
          const isSwapping = swappingId === p.id;
          const otherSwapping = !!swappingId && swappingId !== p.id;
          // Sheltered pets remain *clickable* (opens redemption dialog) but
          // can't be activated. Only block when something else is swapping.
          const tileDisabled = isActive || otherSwapping;

          return (
            <motion.button
              key={p.id}
              whileTap={{ scale: 0.94 }}
              onClick={() => handleSelect(p.id)}
              disabled={tileDisabled}
              className={`relative shrink-0 rounded-xl border-2 p-2 flex flex-col items-center justify-center gap-1 transition-all ${
                isActive
                  ? 'cursor-default scale-105'
                  : isAway
                    ? 'opacity-60 grayscale hover:opacity-90 hover:grayscale-0 cursor-pointer'
                    : otherSwapping
                      ? 'opacity-40 cursor-not-allowed'
                      : 'opacity-70 hover:opacity-100 hover:scale-105 cursor-pointer'
              }`}
              style={{
                width: 72,
                height: 88,
                background: isActive
                  ? `linear-gradient(145deg, ${config.bgFrom}, ${config.bgTo})`
                  : isAway
                    ? 'hsl(var(--destructive) / 0.08)'
                    : 'hsl(var(--muted) / 0.2)',
                borderColor: isActive
                  ? config.borderColor
                  : isAway
                    ? 'hsl(var(--destructive) / 0.4)'
                    : 'hsl(var(--border) / 0.4)',
                boxShadow: isActive ? `0 0 16px ${config.glowColor}` : 'none',
              }}
              title={
                isAway
                  ? `${p.name || p.species} is at the shelter — tap to redeem`
                  : (p.stage === 'dormant' ? 'Mystery egg' : p.name || p.species)
              }
            >
              {/* Sprite or emoji fallback */}
              <div className="flex items-center justify-center" style={{ height: 44 }}>
                {p.stage === "dormant" ? <span className="text-3xl">🥚</span> : sprite ? (
                  <PixelAnimal sprite={sprite} scale={1.4} staticOnly />
                ) : (
                  <span className="text-3xl">{p.emoji}</span>
                )}
              </div>
              <span
                className="text-[9px] font-display tracking-wider truncate max-w-full"
                style={{ color: isActive ? config.textColor : 'hsl(var(--muted-foreground))' }}
              >
                {p.stage === 'dormant' ? 'Egg' : p.name || p.species.slice(0, 6)}
              </span>

              {/* Swap loading overlay */}
              {isSwapping && (
                <div className="absolute inset-0 rounded-xl bg-background/60 flex items-center justify-center backdrop-blur-sm">
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
              )}

              {/* Active dot */}
              {isActive && !isSwapping && (
                <span
                  className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full animate-pulse"
                  style={{ background: config.color, boxShadow: `0 0 6px ${config.color}` }}
                />
              )}

              {/* Shelter badge + fine chip */}
              {isAway && (
                <>
                  <span className="absolute top-0.5 left-0.5 text-[10px]">
                    {isSeized ? '🚨' : '🏚️'}
                  </span>
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-0.5 text-[8px] font-display tracking-wider text-destructive bg-background/90 border border-destructive/40 rounded-full px-1.5 py-0.5 whitespace-nowrap">
                    <Diamond className="w-2 h-2" />
                    {p.seizureFine}
                  </span>
                </>
              )}
            </motion.button>
          );
        })}

        {/* Awaken slot */}
        {onAwaken && (
          <button
            onClick={() => canAwaken && setAwakenOpen(true)}
            disabled={!canAwaken}
            title={awakenReason || 'Awaken a collectible'}
            className={`shrink-0 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 transition-all ${
              canAwaken
                ? 'border-primary/50 text-primary hover:border-primary hover:bg-primary/10 hover:scale-105 cursor-pointer animate-pulse'
                : 'border-muted-foreground/20 text-muted-foreground/40 opacity-50 cursor-not-allowed'
            }`}
            style={{ width: 72, height: 88 }}
          >
            {canAwaken ? (
              <Sparkles className="w-5 h-5" />
            ) : (
              <Plus className="w-5 h-5" />
            )}
            <span className="text-[8px] font-display tracking-widest uppercase text-center leading-tight">
              {canAwaken ? <>+ Awaken</> : <>Awaken<br />Locked</>}
            </span>
          </button>
        )}
      </div>

      {/* Awaken dialog */}
      {onAwaken && (
        <AwakenDialog
          open={awakenOpen}
          onOpenChange={setAwakenOpen}
          collectibles={collectibles}
          awakenedCollectibleIds={awakenedIds}
          slotLimit={slotLimit}
          petCount={pets.length}
          userGems={userGems}
          tier={tier}
          onAwaken={onAwaken}
        />
      )}

      {/* Per-pet redemption dialog (opened from a shelter tile or banner) */}
      {redeemPet && userId && (
        <PetRedemptionDialog
          open={!!redeemPetId}
          onOpenChange={(o) => { if (!o) setRedeemPetId(null); }}
          petId={redeemPet.id}
          petName={redeemPet.name || redeemPet.species}
          petEmoji={redeemPet.emoji}
          petSpecies={redeemPet.species}
          petRarity={redeemPet.rarity}
          userId={userId}
          fineAmount={redeemPet.seizureFine}
          serviceTotal={redeemPet.serviceTotal}
          communityServiceRemaining={redeemPet.communityServiceRemaining}
          userGems={userGems}
          onResolved={() => {
            setRedeemPetId(null);
            onRedeemResolved?.();
          }}
        />
      )}

      {/* Bulk redemption dialog (Redeem All from banner) */}
      {bulkRedeemFines && (
        <BulkRedeemDialog
          open={bulkOpen}
          onOpenChange={setBulkOpen}
          shelteredPets={shelteredPets}
          userGems={userGems}
          bulkRedeemFines={bulkRedeemFines}
          onResolved={() => {
            setBulkOpen(false);
            onRedeemResolved?.();
          }}
        />
      )}
    </div>
  );
}
