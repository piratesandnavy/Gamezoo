import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useHomePet } from '@/components/home-pet/useHomePet';
import type { PetStage } from '@/components/home-pet/useHomePet';
import NamingCeremony from '@/components/home-pet/NamingCeremony';
import PetRoom, { StatRing, STAT_RING_META } from '@/components/home-pet/PetRoom';
import PetShareCard from '@/components/home-pet/PetShareCard';
import RareMoodEvent from '@/components/home-pet/RareMoodEvent';
import PetStickerGenerator from '@/components/home-pet/PetStickerGenerator';
import { playLevelUp } from '@/lib/game-sounds';
import { ArrowLeft, Share2, Sticker } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { RareMoodKey } from '@/components/home-pet/mood-config';

const STAGE_CELEBRATION: Record<PetStage, { title: string; subtitle: string; emoji: string }> = {
  dormant: { title: '', subtitle: '', emoji: '' },
  awake: { title: 'AWAKENED!', subtitle: 'Your companion has come alive!', emoji: '✨' },
  playful: { title: 'PLAYFUL!', subtitle: 'All senses unlocked. The bond grows.', emoji: '🎉' },
  bonded: { title: 'BONDED!', subtitle: 'A true companion. Inseparable.', emoji: '💎' },
};

export default function HomePet() {
  const {
    pet, loading, error, namePet,
    interactStat, checkAwakening, wakeFromHibernation,
    activeItemAnim, isAuthenticated,
    currentRareMood, dismissRareMood,
  } = useHomePet();
  const navigate = useNavigate();
  const [celebration, setCelebration] = useState<PetStage | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [stickerOpen, setStickerOpen] = useState(false);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      navigate('/login');
    }
  }, [loading, isAuthenticated, navigate]);

  // Check awakening on mount
  useEffect(() => {
    if (pet && pet.stage === 'dormant') {
      checkAwakening().then(newStage => {
        if (newStage) {
          setCelebration(newStage);
          playLevelUp();
        }
      });
    }
  }, [pet?.stage]);

  const handleStatTap = useCallback(async (stat: 'nourishment' | 'cleanliness' | 'happiness' | 'rest') => {
    const newStage = await interactStat(stat);
    if (newStage) {
      setCelebration(newStage as PetStage);
      playLevelUp();
    }
  }, [interactStat]);

  const dismissCelebration = useCallback(() => setCelebration(null), []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-3 h-3 rounded-full bg-primary/40 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground text-sm">
        Something went wrong. Please try again.
      </div>
    );
  }

  if (!pet) return null;

  return (
    <div className="min-h-screen pb-8">
      {/* Naming ceremony overlay */}
      <AnimatePresence>
        {!pet.namingComplete && (
          <NamingCeremony
            species={pet.species}
            emoji={pet.emoji}
            rarity={pet.rarity}
            onNameConfirm={namePet}
          />
        )}
      </AnimatePresence>

      {/* Stage celebration overlay */}
      <AnimatePresence>
        {celebration && (
          <motion.div
            className="fixed inset-0 z-50 flex flex-col items-center justify-center"
            style={{ background: 'hsl(230 25% 5% / 0.95)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={dismissCelebration}
          >
            <motion.span
              className="text-6xl mb-4"
              initial={{ scale: 0 }}
              animate={{ scale: [0, 1.3, 1] }}
              transition={{ type: 'spring', stiffness: 200, damping: 12 }}
            >
              {STAGE_CELEBRATION[celebration].emoji}
            </motion.span>
            <motion.h2
              className="font-display text-2xl tracking-widest text-primary"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              {STAGE_CELEBRATION[celebration].title}
            </motion.h2>
            <motion.p
              className="text-sm text-muted-foreground mt-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
            >
              {STAGE_CELEBRATION[celebration].subtitle}
            </motion.p>
            <motion.p
              className="text-[10px] text-muted-foreground/40 mt-6 font-display tracking-widest"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1.5 }}
            >
              TAP TO CONTINUE
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Rare mood event overlay */}
      <RareMoodEvent
        mood={currentRareMood as RareMoodKey | null}
        onDismiss={dismissRareMood}
      />

      {/* Main room */}
      {pet.namingComplete && (
        <div className="pt-2 px-4">
          {/* Back nav */}
          <div className="max-w-md mx-auto mb-2 flex items-center">
            <Link
              to="/profile"
              className="flex items-center gap-1 text-muted-foreground hover:text-foreground text-xs font-display tracking-wider"
            >
              <ArrowLeft className="h-3 w-3" /> PROFILE
            </Link>
            {pet.name && (
              <span className="ml-auto text-xs font-display tracking-widest text-muted-foreground/50 mr-2">
                {pet.name}
              </span>
            )}
            <button
              onClick={() => setStickerOpen(true)}
              className="p-1.5 rounded-md hover:bg-muted/20 text-muted-foreground hover:text-foreground transition-colors mr-1"
              title="Generate sticker"
            >
              <Sticker className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setShareOpen(true)}
              className="p-1.5 rounded-md hover:bg-muted/20 text-muted-foreground hover:text-foreground transition-colors"
              title="Share pet card"
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <PetRoom
            pet={pet}
            activeItemAnim={activeItemAnim}
            onStatTap={handleStatTap}
          />

          {/* Stat controls below pet window */}
          {pet.stage !== 'dormant' && !pet.hibernationStart && (
            <div className="max-w-md mx-auto flex justify-center gap-2 mt-3">
              {STAT_RING_META.map(sm => (
                <StatRing
                  key={sm.key}
                  value={{ nourishment: pet.nourishmentValue, happiness: pet.happinessValue, cleanliness: pet.cleanlinessValue, rest: pet.restValue }[sm.key]}
                  emoji={sm.emoji}
                  color={sm.color}
                  label={sm.label}
                  onTap={() => handleStatTap(sm.key)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Share card modal */}
      {pet.namingComplete && (
        <PetShareCard pet={pet} open={shareOpen} onClose={() => setShareOpen(false)} />
      )}

      {/* Sticker generator modal */}
      {pet.namingComplete && (
        <PetStickerGenerator
          pet={pet}
          open={stickerOpen}
          onClose={() => setStickerOpen(false)}
          rareMood={currentRareMood as RareMoodKey | null}
        />
      )}
    </div>
  );
}
