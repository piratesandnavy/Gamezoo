import React, { useState, useEffect } from 'react';
import { PixelAnimalSprite, RARITY_CONFIG, Rarity } from '@/lib/pixel-animals';
import PixelAnimal from './PixelAnimal';

interface CollectibleCardProps {
  sprite: PixelAnimalSprite;
  revealed?: boolean;
  onReveal?: () => void;
  scale?: number;
}

const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

const CollectibleCard: React.FC<CollectibleCardProps> = ({
  sprite,
  revealed = true,
  onReveal,
  scale = 4,
}) => {
  const [isRevealed, setIsRevealed] = useState(revealed);
  const [isFlipping, setIsFlipping] = useState(false);
  const config = RARITY_CONFIG[sprite.rarity];
  const rarityIdx = RARITY_ORDER.indexOf(sprite.rarity);
  const isHighTier = rarityIdx >= 3; // epic+

  const handleReveal = () => {
    if (isRevealed) return;
    setIsFlipping(true);
    setTimeout(() => {
      setIsRevealed(true);
      setIsFlipping(false);
      onReveal?.();
    }, 600);
  };

  return (
    <div
      onClick={handleReveal}
      className="relative cursor-pointer select-none"
      style={{ perspective: '800px' }}
    >
      <div
        className={`relative transition-transform duration-500 ${isFlipping ? '[transform:rotateY(90deg)]' : ''}`}
        style={{ transformStyle: 'preserve-3d' }}
      >
        {!isRevealed ? (
          /* CARD BACK */
          <div
            className="rounded-xl border-2 flex flex-col items-center justify-center gap-3 p-6"
            style={{
              width: 32 * scale + 48,
              height: 32 * scale + 120,
              background: 'linear-gradient(145deg, hsl(230 25% 12%), hsl(230 25% 8%))',
              borderColor: 'hsl(185 100% 50% / 0.3)',
              boxShadow: '0 0 20px hsl(185 100% 50% / 0.15)',
            }}
          >
            <div className="text-4xl animate-pulse">❓</div>
            <p className="text-xs text-muted-foreground font-body">Tap to reveal</p>
          </div>
        ) : (
          /* CARD FRONT */
          <div
            className="rounded-xl border-2 flex flex-col items-center p-4 gap-2 relative overflow-hidden"
            style={{
              width: 32 * scale + 48,
              height: 32 * scale + 120,
              background: `linear-gradient(145deg, ${config.bgFrom}, ${config.bgTo})`,
              borderColor: config.borderColor,
              boxShadow: `0 0 25px ${config.glowColor}, 0 4px 20px rgba(0,0,0,0.4)`,
            }}
          >
            {/* Shine effect for high tier */}
            {isHighTier && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `linear-gradient(135deg, transparent 30%, ${config.color}15 50%, transparent 70%)`,
                  animation: 'shine 3s ease-in-out infinite',
                }}
              />
            )}

            {/* Rarity badge */}
            <div
              className="px-3 py-0.5 rounded-full text-[10px] font-display uppercase tracking-widest z-10"
              style={{
                color: config.textColor,
                background: `${config.color}22`,
                border: `1px solid ${config.color}44`,
              }}
            >
              {config.label}
            </div>

            {/* Pixel art */}
            <div className="z-10 my-1">
              <PixelAnimal sprite={sprite} scale={scale} />
            </div>

            {/* Name + emoji */}
            <div className="text-center z-10">
              <p className="font-display text-sm" style={{ color: config.textColor }}>
                {sprite.emoji} {sprite.name}
              </p>
              <p className="text-[10px] mt-1 leading-tight opacity-70" style={{ color: config.textColor }}>
                {sprite.description}
              </p>
            </div>

            {/* Particle dots for legendary */}
            {sprite.rarity === 'legendary' && <LegendaryParticles color={config.color} />}
          </div>
        )}
      </div>

      <style>{`
        @keyframes shine {
          0%, 100% { transform: translateX(-100%); }
          50% { transform: translateX(100%); }
        }
        @keyframes float-particle {
          0% { transform: translateY(0) scale(1); opacity: 0.6; }
          100% { transform: translateY(-60px) scale(0); opacity: 0; }
        }
      `}</style>
    </div>
  );
};

const LegendaryParticles: React.FC<{ color: string }> = ({ color }) => {
  const particles = Array.from({ length: 8 }, (_, i) => ({
    left: `${10 + Math.random() * 80}%`,
    delay: `${i * 0.4}s`,
    size: 2 + Math.random() * 3,
  }));

  return (
    <>
      {particles.map((p, i) => (
        <div
          key={i}
          className="absolute bottom-2 rounded-full pointer-events-none"
          style={{
            left: p.left,
            width: p.size,
            height: p.size,
            background: color,
            boxShadow: `0 0 6px ${color}`,
            animation: `float-particle 2.5s ease-out infinite`,
            animationDelay: p.delay,
          }}
        />
      ))}
    </>
  );
};

export default CollectibleCard;
