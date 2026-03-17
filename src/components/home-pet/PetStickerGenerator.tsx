import { useRef, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toPng } from 'html-to-image';
import { X, Download, Share2 } from 'lucide-react';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById } from '@/lib/pixel-animals';
import type { HomePetState } from './useHomePet';
import type { MoodKey, RareMoodKey } from './mood-config';
import { MOOD_VISUALS, STICKER_BG, STICKER_ACCENT, RARE_MOOD_VISUALS } from './mood-config';

interface PetStickerGeneratorProps {
  pet: HomePetState;
  open: boolean;
  onClose: () => void;
  rareMood?: RareMoodKey | null;
}

export default function PetStickerGenerator({ pet, open, onClose, rareMood }: PetStickerGeneratorProps) {
  const stickerRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);

  const mood = (pet.dominantMood as MoodKey) || 'chaotic';
  const bgColor = STICKER_BG[mood];
  const accentColor = STICKER_ACCENT[mood];

  const caption = useMemo(() => {
    const name = pet.name || 'Pet';
    if (rareMood && RARE_MOOD_VISUALS[rareMood]) {
      return RARE_MOOD_VISUALS[rareMood].stickerCaption(name);
    }
    return MOOD_VISUALS[mood].stickerCaption(name);
  }, [pet.name, mood, rareMood]);

  const sprite = useMemo(() => getAnimalById(pet.species), [pet.species]);

  const exportSticker = useCallback(async () => {
    if (!stickerRef.current) return null;
    setGenerating(true);
    try {
      return await toPng(stickerRef.current, {
        width: 512,
        height: 512,
        pixelRatio: 1,
        style: { imageRendering: 'pixelated' },
      });
    } catch {
      return null;
    } finally {
      setGenerating(false);
    }
  }, []);

  const handleDownload = useCallback(async () => {
    const dataUrl = await exportSticker();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${pet.name || 'pet'}-sticker.png`;
    a.click();
  }, [exportSticker, pet.name]);

  const handleShare = useCallback(async () => {
    const dataUrl = await exportSticker();
    if (!dataUrl) return;
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `${pet.name || 'pet'}-sticker.png`, { type: 'image/png' });
      if (navigator.share) {
        await navigator.share({ files: [file], title: caption });
        return;
      }
    } catch { /* fallback */ }
    handleDownload();
  }, [exportSticker, pet.name, caption, handleDownload]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.9)' }}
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
            <button onClick={onClose} className="self-end text-muted-foreground hover:text-foreground">
              <X className="w-5 h-5" />
            </button>

            {/* Sticker preview (scaled down for display) */}
            <div className="rounded-xl overflow-hidden" style={{ transform: 'scale(0.6)', transformOrigin: 'top center' }}>
              <div
                ref={stickerRef}
                style={{
                  width: 512,
                  height: 512,
                  background: `radial-gradient(circle at 50% 40%, ${accentColor}30, ${bgColor})`,
                  border: `8px solid ${accentColor}`,
                  borderRadius: 32,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  position: 'relative',
                  overflow: 'hidden',
                  imageRendering: 'pixelated',
                }}
              >
                {/* Ambient glow */}
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  background: `radial-gradient(circle at 50% 35%, ${accentColor}20, transparent 60%)`,
                  pointerEvents: 'none',
                }} />

                {/* Sprite */}
                <div style={{ marginBottom: 16, imageRendering: 'pixelated' }}>
                  {sprite ? (
                    <PixelAnimal sprite={sprite} scale={12} />
                  ) : (
                    <span style={{ fontSize: 200 }}>{pet.emoji}</span>
                  )}
                </div>

                {/* Caption */}
                <p style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 28,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: accentColor,
                  textShadow: `0 0 20px ${accentColor}60`,
                  textAlign: 'center',
                  padding: '0 24px',
                  margin: 0,
                  lineHeight: 1.3,
                }}>
                  {caption}
                </p>

                {/* Branding */}
                <p style={{
                  position: 'absolute',
                  bottom: 16,
                  fontSize: 10,
                  letterSpacing: '0.3em',
                  color: 'rgba(255,255,255,0.2)',
                  fontFamily: 'monospace',
                  margin: 0,
                }}>
                  GAMEZOO
                </p>
              </div>
            </div>

            {/* Buttons */}
            <div className="flex gap-3 -mt-16">
              <button
                onClick={handleShare}
                disabled={generating}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-display tracking-wider"
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: `1px solid ${accentColor}50`,
                  color: accentColor,
                  opacity: generating ? 0.5 : 1,
                }}
              >
                <Share2 className="w-3.5 h-3.5" />
                SHARE
              </button>
              <button
                onClick={handleDownload}
                disabled={generating}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-display tracking-wider"
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: `1px solid ${accentColor}50`,
                  color: accentColor,
                  opacity: generating ? 0.5 : 1,
                }}
              >
                <Download className="w-3.5 h-3.5" />
                SAVE
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
