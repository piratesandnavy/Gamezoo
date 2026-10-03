import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Utensils, Gamepad2, Bath, Moon, Lock, DoorOpen, Mail, AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useHomePet } from './useHomePet';
import { getSpeciesConfig } from './species-config';
import { getCurrentSticker, ACTIVITY_STICKERS, getAllStickerDefs, getBondRequirements } from './sticker-config';
import type { StickerDef } from './sticker-config';
import type { MoodKey } from './mood-config';
import PetSticker, { StickerViewer } from './PetSticker';
import HatchingRitual from './HatchingRitual';
import PetAvatar from './PetAvatar';
import { RARITY_CONFIG, getAnimalById, type Rarity } from '@/lib/pixel-animals';
import AnimalPoliceRaid from './AnimalPoliceRaid';
import PetRedemption from './PetRedemption';
import ZooPostcard from './ZooPostcard';
import HabitatCarousel from './HabitatCarousel';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import CareStreakIndicator from './CareStreakIndicator';

export default function PetStickerWidget() {
  const { user } = useAuth();
  const {
    pet, allPets, setActivePetId, awakenCollectible, bulkRedeemFines,
    loading, interactStat, checkAwakening, namePet, currentRareMood, dismissRareMood,
    neglectTier, showSeizureCutscene, dismissSeizureCutscene,
    donatePet, startNewEgg, payFineAndStartService, completeRedemption,
    postcards, unreadPostcardCount, markPostcardRead,
    loadPet, loadAllPets,
  } = useHomePet();

  const tier = user?.subscriptionTier || 'free';
  const slotLimit: number = tier === 'ultra' ? Infinity : tier === 'pro' ? 5 : 2;

  const [activeActivity, setActiveActivity] = useState<string | null>(null);
  const [viewerSticker, setViewerSticker] = useState<StickerDef | null>(null);
  const [showMysteryPrompt, setShowMysteryPrompt] = useState(false);
  const [showDonateConfirm, setShowDonateConfirm] = useState(false);
  const [showPostcard, setShowPostcard] = useState(false);
  const [activePostcard, setActivePostcard] = useState<typeof postcards[0] | null>(null);
  const [seenIds, setSeenIds] = useState<Set<string>>(() => {
    const stored = localStorage.getItem('gamezoo-seen-stickers');
    return stored ? new Set(JSON.parse(stored)) : new Set();
  });

  // Check awakening on mount
  useEffect(() => {
    if (pet?.stage === 'dormant' && !pet.seizedAt && !pet.donatedAt) {
      checkAwakening();
    }
  }, [pet?.stage, checkAwakening]);

  // Track seen stickers
  useEffect(() => {
    if (!pet || pet.seizedAt || pet.donatedAt) return;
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
    if (!seenIds.has(activityId)) {
      const next = new Set(seenIds);
      next.add(activityId);
      setSeenIds(next);
      localStorage.setItem('gamezoo-seen-stickers', JSON.stringify([...next]));
    }
    await interactStat(statKey);
    setTimeout(() => setActiveActivity(null), 3000);
  }, [pet, interactStat, seenIds]);

  const handleDonate = useCallback(async () => {
    setShowDonateConfirm(false);
    await donatePet();
  }, [donatePet]);

  const handleOpenPostcard = useCallback(() => {
    if (postcards.length > 0) {
      setActivePostcard(postcards[0]);
      setShowPostcard(true);
    }
  }, [postcards]);

  if (loading || !pet) return null;

  // Seizure cutscene overlay
  if (showSeizureCutscene) {
    return (
      <AnimalPoliceRaid
        petName={pet.name || 'Your pet'}
        petEmoji={pet.emoji}
        fineAmount={pet.seizureFine}
        gamesRequired={pet.serviceTotal ?? 1}
        onDismiss={dismissSeizureCutscene}
      />
    );
  }

  // Empty room state — only takes over the widget when this is the user's
  // ONLY pet. With siblings, the active pet keeps living its life and the
  // sheltered one is redeemable from the carousel.
  const healthyOthers = allPets.filter(p => p.id !== pet.id && !p.seizedAt && !p.donatedAt);
  if ((pet.seizedAt || pet.donatedAt) && healthyOthers.length === 0) {
    return (
      <>
        <PetRedemption
          petId={pet.id}
          petName={pet.name || 'Your pet'}
          petEmoji={pet.emoji}
          petSpecies={pet.species}
          petRarity={pet.rarity}
          userId={user?.id || ''}
          fineAmount={pet.seizureFine}
          serviceTotal={pet.serviceTotal ?? 1}
          communityServiceRemaining={pet.communityServiceRemaining}
          userGems={user?.gems || 0}
          onFinePaid={payFineAndStartService}
          onServiceComplete={completeRedemption}
          onNewEgg={startNewEgg}
          onBuyout={completeRedemption}
        />
        {/* Postcard notification */}
        {unreadPostcardCount > 0 && (
          <motion.button
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            onClick={handleOpenPostcard}
            className="mt-2 mx-auto flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-xs font-display tracking-wider text-primary hover:bg-primary/20 transition-all"
          >
            <Mail className="w-4 h-4" />
            {unreadPostcardCount} postcard{unreadPostcardCount !== 1 ? 's' : ''} from the zoo
          </motion.button>
        )}
        {activePostcard && (
          <ZooPostcard
            open={showPostcard}
            onClose={() => { setShowPostcard(false); setActivePostcard(null); }}
            petName={activePostcard.residentName}
            petEmoji={activePostcard.residentEmoji}
            petSpecies={activePostcard.residentSpecies}
            petRarity={activePostcard.residentRarity}
            message={activePostcard.message}
            onMarkRead={() => markPostcardRead(activePostcard.id)}
          />
        )}
      </>
    );
  }

  // Single hatching ritual for any pet that still needs a name
  if (!pet.namingComplete) {
    const rarityOrder: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
    const rk = (rarityOrder.includes(pet.rarity as Rarity) ? pet.rarity : 'common') as Rarity;
    const rc = RARITY_CONFIG[rk];
    const label = getAnimalById(pet.species)?.name ?? (pet.species.charAt(0).toUpperCase() + pet.species.slice(1));
    return (
      <HatchingRitual
        pet={<PetAvatar species={pet.species} emoji={pet.emoji} rarity={pet.rarity} size={150} />}
        defaultName={String(label)}
        speciesLabel={`${pet.emoji} ${label}`}
        rarityLabel={rc.label}
        rarityColor={rc.color}
        rarityIndex={rarityOrder.indexOf(rk)}
        onConfirmName={namePet}
        onDone={() => {}}
      />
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

  // Gallery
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
      {/* Neglect warning banner */}
      <AnimatePresence>
        {neglectTier === 'warning' && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="rounded-lg bg-yellow-500/10 border border-yellow-500/30 px-3 py-2 text-center"
          >
            <p className="text-[10px] text-yellow-400 font-display tracking-wider animate-pulse">
              ⚠️ Your pet is getting neglected!
            </p>
          </motion.div>
        )}
        {neglectTier === 'investigation' && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="rounded-lg bg-destructive/10 border border-destructive/30 px-3 py-2 text-center"
          >
            <p className="text-[10px] text-destructive font-display tracking-wider animate-pulse">
              🚨 Animal welfare investigation! Strike {pet.neglectStrikes}/3 — Take care of {name}!
            </p>
          </motion.div>
        )}
      </AnimatePresence>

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
        <div className="flex items-center gap-2">
          {/* Postcard badge */}
          {unreadPostcardCount > 0 && (
            <button
              onClick={handleOpenPostcard}
              className="relative p-1 text-primary hover:text-primary/80 transition-colors"
              title="Postcards from the zoo"
            >
              <Mail className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-destructive text-[8px] text-destructive-foreground flex items-center justify-center font-bold">
                {unreadPostcardCount}
              </span>
            </button>
          )}
          {/* Donate button */}
          {!isDormant && (
            <button
              onClick={() => setShowDonateConfirm(true)}
              className="p-1 text-muted-foreground/40 hover:text-muted-foreground/70 transition-colors"
              title="Release to Zoo"
            >
              <DoorOpen className="w-4 h-4" />
            </button>
          )}
          <span className="text-[10px] font-display tracking-widest text-muted-foreground uppercase">
            {pet.stage}
          </span>
        </div>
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

      <CareStreakIndicator
        streak={pet.currentStreak}
        stage={pet.stage}
        lastCareDay={pet.lastCareDay}
        showTrack
        className="mx-auto w-full max-w-sm"
      />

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

      {/* Donate confirmation dialog */}
      <Dialog open={showDonateConfirm} onOpenChange={setShowDonateConfirm}>
        <DialogContent className="max-w-xs text-center">
          <DialogHeader>
            <DialogTitle className="text-base font-display tracking-wider">🏡 Release to Zoo</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Are you sure? <strong>{name}</strong> will live at the GameZoo shelter. You'll receive a new egg.
          </p>
          <div className="flex gap-2 mt-2">
            <Button variant="outline" onClick={() => setShowDonateConfirm(false)} className="flex-1 font-display tracking-wider text-xs">
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDonate} className="flex-1 font-display tracking-wider text-xs">
              Release {pet.emoji}
            </Button>
          </div>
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
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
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

      {/* Habitat carousel — shows all pets and the Awaken collectible entry */}
      <HabitatCarousel
        pets={allPets}
        activePetId={pet?.id}
        onSelect={setActivePetId}
        collectibles={user?.collectibles || []}
        slotLimit={slotLimit}
        userGems={user?.gems || 0}
        tier={tier}
        onAwaken={awakenCollectible}
        userId={user?.id}
        bulkRedeemFines={bulkRedeemFines}
        onRedeemResolved={async () => { await loadPet(); await loadAllPets(); }}
      />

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

      {/* Postcard dialog */}
      {activePostcard && (
        <ZooPostcard
          open={showPostcard}
          onClose={() => { setShowPostcard(false); setActivePostcard(null); }}
          petName={activePostcard.residentName}
          petEmoji={activePostcard.residentEmoji}
          petSpecies={activePostcard.residentSpecies}
          petRarity={activePostcard.residentRarity}
          message={activePostcard.message}
          onMarkRead={() => markPostcardRead(activePostcard.id)}
        />
      )}
    </motion.div>
  );
}
