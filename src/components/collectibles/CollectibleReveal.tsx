import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { PixelAnimalSprite, RARITY_CONFIG, Rarity } from '@/lib/pixel-animals';
import PixelAnimal from './PixelAnimal';
import { fireConfetti } from '@/lib/confetti';
import { playRevealDrumroll, playFlip, playVictory, playLevelUp, playScore } from '@/lib/game-sounds';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

interface CollectibleRevealProps {
  sprite: PixelAnimalSprite;
  onClose: () => void;
}

const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

const CollectibleReveal: React.FC<CollectibleRevealProps> = ({ sprite, onClose }) => {
  const [phase, setPhase] = useState<'glow' | 'flip' | 'revealed'>('glow');
  const [customName, setCustomName] = useState('');
  const [claiming, setClaiming] = useState(false);
  const navigate = useNavigate();
  const config = RARITY_CONFIG[sprite.rarity];
  const rarityIdx = RARITY_ORDER.indexOf(sprite.rarity);
  const isHighTier = rarityIdx >= 2; // rare+

  useEffect(() => {
    // Drumroll during glow phase
    playRevealDrumroll();

    const t1 = setTimeout(() => {
      setPhase('flip');
      playFlip();
    }, 1200);

    const t2 = setTimeout(() => {
      setPhase('revealed');

      // Rarity-specific victory sound
      if (rarityIdx >= 3) {
        playVictory();
      } else if (rarityIdx >= 2) {
        playLevelUp();
      } else {
        playScore();
      }

      // Screen shake
      const shakeIntensity = isHighTier ? 'heavy' : 'medium';
      window.dispatchEvent(new CustomEvent('game-shake', { detail: shakeIntensity }));

      // Confetti
      if (isHighTier) {
        fireConfetti();
        if (rarityIdx >= 3) {
          setTimeout(() => fireConfetti(), 400);
        }
      }
    }, 2000);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isHighTier, rarityIdx]);

  const handleClaim = async () => {
    setClaiming(true);
    try {
      // Update name if user provided a custom one
      const finalName = customName.trim();
      if (finalName && finalName !== sprite.name) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from('collectibles')
            .update({ name: finalName })
            .eq('user_id', user.id)
            .eq('game_id', sprite.id.startsWith('welcome-gift-') ? sprite.id : `welcome-gift-${sprite.id}`);
        }
      }
    } catch (e) {
      // Non-critical — proceed anyway
    }
    onClose();
    navigate('/profile');
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center"
      >
        {/* Backdrop */}
        <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />

        {/* Radial glow behind card */}
        <motion.div
          className="absolute rounded-full"
          initial={{ scale: 0, opacity: 0 }}
          animate={{
            scale: phase === 'glow' ? [0, 1.5] : [1.5, 2],
            opacity: phase === 'revealed' ? 0.3 : [0, 0.6],
          }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          style={{
            width: 400,
            height: 400,
            background: `radial-gradient(circle, ${config.color}40, transparent 70%)`,
          }}
        />

        {/* Content column */}
        <div className="relative z-10 flex flex-col items-center gap-5">
          {/* Card container */}
          <motion.div style={{ perspective: '1000px' }}>
            {/* CARD BACK (pre-flip) */}
            <AnimatePresence mode="wait">
              {phase === 'glow' && (
                <motion.div
                  key="back"
                  initial={{ scale: 0.5, opacity: 0, rotateY: 0 }}
                  animate={{ scale: 1, opacity: 1, rotateY: 0 }}
                  exit={{ rotateY: 90, opacity: 0 }}
                  transition={{ duration: 0.6, ease: 'easeInOut' }}
                  className="rounded-2xl border-2 flex flex-col items-center justify-center gap-4 p-8"
                  style={{
                    width: 220,
                    height: 310,
                    background: 'linear-gradient(145deg, hsl(230 25% 14%), hsl(230 25% 8%))',
                    borderColor: 'hsl(185 100% 50% / 0.4)',
                    boxShadow: `0 0 40px hsl(185 100% 50% / 0.2), 0 0 80px ${config.glowColor}`,
                  }}
                >
                  <motion.div
                    className="text-5xl"
                    animate={{ scale: [1, 1.15, 1] }}
                    transition={{ repeat: Infinity, duration: 1.5 }}
                  >
                    🎁
                  </motion.div>
                  <p className="text-sm font-display tracking-wider text-muted-foreground animate-pulse">
                    WELCOME GIFT
                  </p>
                </motion.div>
              )}

              {phase === 'flip' && (
                <motion.div
                  key="flipping"
                  initial={{ rotateY: -90, opacity: 0 }}
                  animate={{ rotateY: 0, opacity: 1 }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  className="rounded-2xl border-2 flex flex-col items-center justify-center"
                  style={{
                    width: 220,
                    height: 310,
                    background: `linear-gradient(145deg, ${config.bgFrom}, ${config.bgTo})`,
                    borderColor: config.borderColor,
                    boxShadow: `0 0 40px ${config.glowColor}, 0 8px 30px rgba(0,0,0,0.5)`,
                  }}
                >
                  <motion.div
                    className="text-4xl"
                    animate={{ scale: [0.8, 1.3, 1] }}
                    transition={{ duration: 0.6, delay: 0.2 }}
                  >
                    ✨
                  </motion.div>
                </motion.div>
              )}

              {phase === 'revealed' && (
                <motion.div
                  key="front"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.5, type: 'spring', bounce: 0.3 }}
                  className="rounded-2xl border-2 flex flex-col items-center p-5 gap-3 relative overflow-hidden"
                  style={{
                    width: 220,
                    height: 310,
                    background: `linear-gradient(145deg, ${config.bgFrom}, ${config.bgTo})`,
                    borderColor: config.borderColor,
                    boxShadow: `0 0 50px ${config.glowColor}, 0 8px 30px rgba(0,0,0,0.5)`,
                  }}
                >
                  {/* Shine sweep */}
                  <motion.div
                    className="absolute inset-0 pointer-events-none"
                    initial={{ x: '-100%' }}
                    animate={{ x: '200%' }}
                    transition={{ duration: 1.5, delay: 0.3, ease: 'easeInOut' }}
                    style={{
                      background: `linear-gradient(105deg, transparent 40%, ${config.color}20 50%, transparent 60%)`,
                    }}
                  />

                  {/* Rarity badge */}
                  <motion.div
                    initial={{ y: -20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    className="px-3 py-0.5 rounded-full text-[10px] font-display uppercase tracking-widest z-10"
                    style={{
                      color: config.textColor,
                      background: `${config.color}22`,
                      border: `1px solid ${config.color}44`,
                    }}
                  >
                    {config.label}
                  </motion.div>

                  {/* Pixel art */}
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.3, type: 'spring', bounce: 0.4 }}
                    className="z-10"
                  >
                    <PixelAnimal sprite={sprite} scale={4} />
                  </motion.div>

                  {/* Name + desc */}
                  <motion.div
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="text-center z-10"
                  >
                    <p className="font-display text-base" style={{ color: config.textColor }}>
                      {sprite.emoji} {sprite.name}
                    </p>
                    <p
                      className="text-[10px] mt-1 leading-tight opacity-70"
                      style={{ color: config.textColor }}
                    >
                      {sprite.description}
                    </p>
                  </motion.div>

                  {/* Legendary particles */}
                  {sprite.rarity === 'legendary' && <FloatingParticles color={config.color} />}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Naming + Claim UI */}
          {phase === 'revealed' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
              className="flex flex-col items-center gap-3 w-full max-w-[260px]"
            >
              <p className="text-sm font-display tracking-wider text-muted-foreground text-center">
                🎉 You got a collectible pet!
              </p>

              <Input
                placeholder={`Name your pet (default: ${sprite.name})`}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                maxLength={24}
                className="text-center text-sm bg-black/40 border-white/20 text-white placeholder:text-white/40"
              />

              <Button
                onClick={handleClaim}
                disabled={claiming}
                className="w-full font-display tracking-wider text-sm"
                style={{
                  background: `linear-gradient(135deg, ${config.color}, ${config.borderColor})`,
                  color: '#fff',
                  border: 'none',
                }}
              >
                {claiming ? 'Adding...' : '✨ Add to My Collection'}
              </Button>
            </motion.div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

const FloatingParticles: React.FC<{ color: string }> = ({ color }) => {
  const particles = Array.from({ length: 10 }, (_, i) => ({
    left: `${5 + Math.random() * 90}%`,
    delay: i * 0.3,
    size: 2 + Math.random() * 3,
    duration: 2 + Math.random() * 2,
  }));

  return (
    <>
      {particles.map((p, i) => (
        <motion.div
          key={i}
          className="absolute bottom-2 rounded-full pointer-events-none"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            background: color,
            boxShadow: `0 0 6px ${color}`,
          }}
          animate={{
            y: [0, -80],
            opacity: [0.7, 0],
            scale: [1, 0.3],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            repeat: Infinity,
            ease: 'easeOut',
          }}
        />
      ))}
    </>
  );
};

export default CollectibleReveal;
