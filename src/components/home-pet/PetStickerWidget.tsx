import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Utensils, Gamepad2, Bath, Moon, Lock } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useHomePet } from './useHomePet';
import { getSpeciesConfig } from './species-config';
import { getCurrentSticker, ACTIVITY_STICKERS, getAllStickerDefs, getBondRequirements } from './sticker-config';
import type { StickerDef } from './sticker-config';
import type { MoodKey } from './mood-config';
import PetSticker, { StickerViewer } from './PetSticker';
import NamingCeremony from './NamingCeremony';
import { Button } from '@/components/ui/button';

export default function PetStickerWidget() {
  const { pet, loading, interactStat, checkAwakening, namePet, currentRareMood, dismissRareMood } = useHomePet();
  const [activeActivity, setActiveActivity] = useState<string | null>(null);
  const [viewerSticker, setViewerSticker] = useState<StickerDef | null>(null);
  const [showMysteryPrompt, setShowMysteryPrompt] = useState(false);
  const [seenIds, setSeenIds] = useState<Set<string>>(() => {
    const stored = localStorage.getItem('gamezoo-seen-stickers');
    return stored ? new Set(JSON.parse(stored)) : new Set();
  });

  // Check awakening on mount
  useEffect(() => {
    if (pet?.stage === 'dormant') {
      checkAwakening();
    }
  }, [pet?.stage, checkAwakening]);

  // Track seen stickers
  useEffect(() => {
    if (!pet) return;
    const current = getCurrentSticker(
      pet.dominantMood as MoodKey | null,
      currentRareMood,
      pet.stage,
      { nourishment: pet.nourishmentValue, happiness: pet.happinessValue, cleanliness: pet.cleanlinessValue, rest: pet.restValue },
    );
    if (!seenIds.has(current.id)) {
      const next = new Set(seenIds);
      next.add(current.id);
      setSeenIds(next);
      localStorage.setItem('gamezoo-seen-stickers', JSON.stringify([...next]));
    }
  }, [pet, currentRareMood, seenIds]);

  const handleAction = useCallback(async (statKey: 'nourishment' | 'cleanliness' | 'happiness' | 'rest', activityId: string) => {
    if (!pet || pet.stage === 'dormant') return;
    setActiveActivity(activityId);
    // Mark activity sticker as seen
    if (!seenIds.has(activityId)) {
      const next = new Set(seenIds);
      next.add(activityId);
      setSeenIds(next);
      localStorage.setItem('gamezoo-seen-stickers', JSON.stringify([...next]));
    }
    await interactStat(statKey);
    setTimeout(() => setActiveActivity(null), 3000);
  }, [pet, interactStat, seenIds]);

  if (loading || !pet) return null;

  // Show naming ceremony if needed
  if (!pet.namingComplete) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl gradient-card neon-border p-6"
      >
        <NamingCeremony
          species={pet.species}
          emoji={pet.emoji}
          rarity={pet.rarity}
          onNameConfirm={namePet}
        />
      </motion.div>
    );
  }

  const speciesConfig = getSpeciesConfig(pet.species);
  const name = pet.name || 'Pet';

  // Determine active sticker
  const activeSticker = activeActivity && ACTIVITY_STICKERS[activeActivity]
    ? ACTIVITY_STICKERS[activeActivity]
    : getCurrentSticker(
        pet.dominantMood as MoodKey | null,
        currentRareMood,
        pet.stage,
        { nourishment: pet.nourishmentValue, happiness: pet.happinessValue, cleanliness: pet.cleanlinessValue, rest: pet.restValue },
      );

  // Gallery: all seen stickers (include bond/seasonal)
  const totalLifetime = pet.gamesPlayedCount || 0;
  const bestStreak = pet.bestStreak || 0;
  const allDefs = getAllStickerDefs(bestStreak, totalLifetime);
  const galleryStickers = allDefs.filter((s) => seenIds.has(s.id));
  const bondReqs = getBondRequirements(bestStreak, totalLifetime);
  const lockedBonds = bondReqs.filter((b) => !b.unlocked);

  const isDormant = pet.stage === 'dormant';

  const actions = [
    { key: 'nourishment' as const, id: 'feed', icon: Utensils, label: speciesConfig.foodEmoji, tip: 'Feed' },
    { key: 'happiness' as const, id: 'play', icon: Gamepad2, label: speciesConfig.toyEmoji, tip: 'Play' },
    { key: 'cleanliness' as const, id: 'bathe', icon: Bath, label: '🛁', tip: 'Bathe' },
    { key: 'rest' as const, id: 'rest', icon: Moon, label: '💤', tip: 'Rest' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl gradient-card neon-border p-4 space-y-4"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="font-display text-sm font-bold tracking-widest text-foreground">
          {name}
          {pet.dominantMood && (
            <span className="ml-2 text-[10px] text-muted-foreground font-normal tracking-wider uppercase">
              {pet.dominantMood}
            </span>
          )}
        </h2>
        <span className="text-[10px] font-display tracking-widest text-muted-foreground uppercase">
          {pet.stage}
        </span>
      </div>

      {/* Active sticker display */}
      <div className="flex justify-center">
        <PetSticker
          sticker={activeSticker}
          species={pet.species}
          emoji={pet.emoji}
          petName={name}
          size={180}
          onClick={() => setViewerSticker(activeSticker)}
        />
      </div>

      {/* Caption */}
      <p className="text-center text-xs text-muted-foreground font-display tracking-wider">
        {activeSticker.caption(name)}
      </p>

      {/* Four action buttons */}
      <div className="flex justify-center gap-3">
        {actions.map((a) => (
          <Button
            key={a.id}
            variant="outline"
            size="icon"
            disabled={isDormant}
            onClick={() => handleAction(a.key, a.id)}
            className={`h-11 w-11 rounded-xl border-border/40 text-lg transition-all ${
              activeActivity === a.id ? 'ring-2 ring-primary scale-110' : ''
            } ${isDormant ? 'opacity-40' : 'hover:scale-105'}`}
            title={a.tip}
          >
            {a.label}
          </Button>
        ))}
        {/* Mystery locked action */}
        <Button
          variant="outline"
          size="icon"
          onClick={() => setShowMysteryPrompt(true)}
          className="h-11 w-11 rounded-xl border-dashed border-2 border-muted-foreground/30 text-muted-foreground/50 hover:text-muted-foreground/70 hover:border-muted-foreground/50 transition-all hover:scale-105"
          title="???"
        >
          <Lock className="h-4 w-4" />
        </Button>
      </div>

      {/* Mystery prompt dialog */}
      <Dialog open={showMysteryPrompt} onOpenChange={setShowMysteryPrompt}>
        <DialogContent className="max-w-xs text-center">
          <DialogHeader>
            <DialogTitle className="text-base font-display tracking-wider">🔮 ???</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground italic leading-relaxed">
            You will know when you or your pet has a new skill. Keep playing...
          </p>
        </DialogContent>
      </Dialog>

      {isDormant && (
        <p className="text-center text-[10px] text-muted-foreground font-display tracking-wider">
          Play 3 games to awaken your pet
        </p>
      )}

      {/* Sticker gallery strip */}
      {(galleryStickers.length > 0 || lockedBonds.length > 0) && (
        <div className="space-y-2">
          <p className="text-[10px] font-display tracking-widest text-muted-foreground uppercase">
            Stickers ({galleryStickers.length}{lockedBonds.length > 0 ? ` + ${lockedBonds.length} locked` : ''})
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1 themed-scrollbar">
            {galleryStickers.map((s) => (
              <PetSticker
                key={s.id}
                sticker={s}
                species={pet.species}
                emoji={pet.emoji}
                petName={name}
                size={56}
                onClick={() => setViewerSticker(s)}
              />
            ))}
            {lockedBonds.map((b) => (
              <PetSticker
                key={b.sticker.id}
                sticker={b.sticker}
                species={pet.species}
                emoji={pet.emoji}
                petName={name}
                size={56}
                locked
                lockTooltip={b.requirement}
              />
            ))}
          </div>
        </div>
      )}

      {/* Full-size viewer */}
      {viewerSticker && (
        <StickerViewer
          sticker={viewerSticker}
          species={pet.species}
          emoji={pet.emoji}
          petName={name}
          open={!!viewerSticker}
          onClose={() => setViewerSticker(null)}
        />
      )}
    </motion.div>
  );
}
