import { useRef, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toPng } from 'html-to-image';
import { X, Share2, Copy, Check, Download } from 'lucide-react';
import type { HomePetState } from './useHomePet';
import { getTimeOfDay, PALETTES } from './PetRoom';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById } from '@/lib/pixel-animals';

interface PetShareCardProps {
  pet: HomePetState;
  open: boolean;
  onClose: () => void;
}

const STAT_META = [
  { key: 'nourishment' as const, emoji: '🍜', label: 'Nourishment' },
  { key: 'happiness' as const, emoji: '⚽', label: 'Happiness' },
  { key: 'cleanliness' as const, emoji: '🧼', label: 'Cleanliness' },
  { key: 'rest' as const, emoji: '💤', label: 'Rest' },
];

const STAGE_LABELS: Record<string, string> = {
  dormant: 'Dormant',
  awake: 'Awake',
  playful: 'Playful',
  bonded: 'Bonded',
};

const RARITY_COLORS: Record<string, string> = {
  common: '#9ca3af',
  uncommon: '#22c55e',
  rare: '#3b82f6',
  epic: '#a855f7',
  legendary: '#f59e0b',
};

export default function PetShareCard({ pet, open, onClose }: PetShareCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);

  const timeOfDay = useMemo(() => getTimeOfDay(), []);
  const p = PALETTES[timeOfDay];

  const stats = useMemo(() => ({
    nourishment: pet.nourishmentValue,
    happiness: pet.happinessValue,
    cleanliness: pet.cleanlinessValue,
    rest: pet.restValue,
  }), [pet.nourishmentValue, pet.happinessValue, pet.cleanlinessValue, pet.restValue]);

  const generateImage = useCallback(async () => {
    if (!cardRef.current) return null;
    setGenerating(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        width: 360,
        height: 640,
        pixelRatio: 2,
      });
      return dataUrl;
    } catch {
      return null;
    } finally {
      setGenerating(false);
    }
  }, []);

  const handleShare = useCallback(async () => {
    const dataUrl = await generateImage();
    if (dataUrl && navigator.share) {
      try {
        const res = await fetch(dataUrl);
        const blob = await res.blob();
        const file = new File([blob], `${pet.name || 'pet'}-card.png`, { type: 'image/png' });
        await navigator.share({
          title: `${pet.name}'s Home`,
          text: `Check out my pet ${pet.name} on GameZoo!`,
          files: [file],
        });
        return;
      } catch { /* fallback below */ }
    }
    // Fallback: copy link
    handleCopyLink();
  }, [generateImage, pet.name]);

  const handleDownload = useCallback(async () => {
    const dataUrl = await generateImage();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${pet.name || 'pet'}-card.png`;
    a.click();
  }, [generateImage, pet.name]);

  const handleCopyLink = useCallback(() => {
    navigator.clipboard.writeText('https://gamezoo.lovable.app').then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, []);

  const rarityColor = RARITY_COLORS[pet.rarity] || RARITY_COLORS.common;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.85)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="flex flex-col items-center gap-4"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button onClick={onClose} className="self-end text-muted-foreground hover:text-foreground">
              <X className="w-5 h-5" />
            </button>

            {/* The Card */}
            <div
              ref={cardRef}
              className="relative overflow-hidden rounded-2xl"
              style={{
                width: 360,
                height: 640,
                background: typeof p.wall === 'string' && p.wall.startsWith('linear') ? p.wall : p.wall,
                fontFamily: "'JetBrains Mono', monospace",
              }}
            >
              {/* Wall glow */}
              <div className="absolute inset-0" style={{ background: p.wallGlow }} />

              {/* Mini window / sky */}
              <div className="absolute rounded-sm overflow-hidden"
                style={{
                  top: 40,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  width: 200,
                  height: 120,
                  border: `3px solid ${p.frameColor}`,
                }}
              >
                {/* Sky gradient */}
                <div className="absolute inset-0" style={{
                  background: p.skyLayers.length > 1
                    ? p.skyLayers[p.skyLayers.length - 1]
                    : p.skyLayers[0],
                }} />
                {/* Celestial body */}
                <div className="absolute" style={{
                  top: p.celestial === 'moon' ? 20 : 15,
                  right: 30,
                  width: p.celestial === 'moon' ? 22 : 28,
                  height: p.celestial === 'moon' ? 22 : 28,
                  borderRadius: '50%',
                  background: p.celestial === 'moon' ? '#d0d8f0'
                    : p.celestial === 'sunset' ? '#f8a030'
                    : '#fde878',
                  boxShadow: p.celestial === 'moon'
                    ? '0 0 12px rgba(200,210,240,0.4)'
                    : p.celestial === 'sunset'
                    ? '0 0 20px rgba(248,160,48,0.6)'
                    : '0 0 20px rgba(255,220,100,0.5)',
                }} />
                {/* Window sill */}
                <div className="absolute bottom-0 left-0 right-0 h-3" style={{ background: p.sillColor }} />
              </div>

              {/* Floor */}
              <div className="absolute left-0 right-0 bottom-0" style={{
                height: '35%',
                background: p.floor,
              }}>
                <div className="absolute inset-0" style={{ background: p.floorGlow }} />
              </div>

              {/* Pet sprite - centered */}
              <div className="absolute flex flex-col items-center" style={{
                top: '38%',
                left: '50%',
                transform: 'translateX(-50%)',
              }}>
                {(() => {
                  const sprite = getAnimalById(pet.species);
                  return sprite
                    ? <PixelAnimal sprite={sprite} scale={3} />
                    : <span style={{ fontSize: 72, lineHeight: 1 }}>{pet.emoji}</span>;
                })()}
              </div>

              {/* Pet name */}
              <div className="absolute w-full text-center" style={{ top: '56%' }}>
                <p style={{
                  fontSize: 22,
                  fontWeight: 700,
                  letterSpacing: '0.15em',
                  color: p.moodColor,
                  textShadow: `0 0 12px ${p.moodColor}50`,
                  margin: 0,
                }}>
                  {pet.name || 'Unnamed'}
                </p>
                {/* Stage + mood badges */}
                <div className="flex items-center justify-center gap-2 mt-2">
                  <span style={{
                    fontSize: 9,
                    letterSpacing: '0.2em',
                    padding: '2px 8px',
                    borderRadius: 999,
                    border: `1px solid ${p.moodBorder}`,
                    background: p.moodBg,
                    color: p.moodColor,
                  }}>
                    {STAGE_LABELS[pet.stage] || pet.stage.toUpperCase()}
                  </span>
                  {pet.dominantMood && (
                    <span style={{
                      fontSize: 9,
                      letterSpacing: '0.15em',
                      padding: '2px 8px',
                      borderRadius: 999,
                      border: `1px solid ${p.moodBorder}`,
                      background: p.moodBg,
                      color: p.moodColor,
                      opacity: 0.7,
                    }}>
                      {pet.dominantMood.toUpperCase()}
                    </span>
                  )}
                </div>
              </div>

              {/* Stat bars */}
              <div className="absolute left-6 right-6" style={{ top: '68%' }}>
                <div className="flex flex-col gap-2.5">
                  {STAT_META.map(s => {
                    const val = stats[s.key];
                    return (
                      <div key={s.key} className="flex items-center gap-2">
                        <span style={{ fontSize: 14, width: 20, textAlign: 'center' }}>{s.emoji}</span>
                        <div className="flex-1 h-2 rounded-full overflow-hidden" style={{
                          background: 'rgba(255,255,255,0.08)',
                        }}>
                          <div className="h-full rounded-full" style={{
                            width: `${Math.max(2, val)}%`,
                            background: val < 25
                              ? 'hsl(0 70% 55%)'
                              : val < 50
                              ? 'hsl(45 80% 55%)'
                              : 'hsl(150 60% 45%)',
                            transition: 'width 0.3s',
                          }} />
                        </div>
                        <span style={{
                          fontSize: 9,
                          color: 'rgba(255,255,255,0.4)',
                          width: 28,
                          textAlign: 'right',
                          fontFamily: 'monospace',
                        }}>
                          {Math.round(val)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer branding */}
              <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-4 py-3">
                <span style={{
                  fontSize: 8,
                  letterSpacing: '0.25em',
                  color: 'rgba(255,255,255,0.25)',
                  fontFamily: 'monospace',
                }}>
                  GAMEZOO.LOVABLE.APP
                </span>
                <span style={{
                  fontSize: 8,
                  letterSpacing: '0.2em',
                  padding: '1px 6px',
                  borderRadius: 4,
                  border: `1px solid ${rarityColor}40`,
                  color: rarityColor,
                  fontFamily: 'monospace',
                }}>
                  {pet.rarity.toUpperCase()}
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex gap-3">
              <button
                onClick={handleShare}
                disabled={generating}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-display tracking-wider"
                style={{
                  background: p.moodBg,
                  border: `1px solid ${p.moodBorder}`,
                  color: p.moodColor,
                  opacity: generating ? 0.5 : 1,
                }}
              >
                <Share2 className="w-3.5 h-3.5" />
                SHARE
              </button>
              <button
                onClick={handleDownload}
                disabled={generating}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-display tracking-wider"
                style={{
                  background: p.moodBg,
                  border: `1px solid ${p.moodBorder}`,
                  color: p.moodColor,
                  opacity: generating ? 0.5 : 1,
                }}
              >
                <Download className="w-3.5 h-3.5" />
                SAVE
              </button>
              <button
                onClick={handleCopyLink}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-display tracking-wider"
                style={{
                  background: p.moodBg,
                  border: `1px solid ${p.moodBorder}`,
                  color: p.moodColor,
                }}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'COPIED' : 'LINK'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
