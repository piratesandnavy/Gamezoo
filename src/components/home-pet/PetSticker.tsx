import { useRef, useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toPng } from 'html-to-image';
import { X, Download, Share2, Lock } from 'lucide-react';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById } from '@/lib/pixel-animals';
import type { StickerDef } from './sticker-config';
import { isSpecialSticker } from './sticker-config';

interface PetStickerProps {
  sticker: StickerDef;
  species: string;
  emoji: string;
  petName: string;
  size?: number;
  onClick?: () => void;
  /** If true, render as locked/greyed-out with a lock icon */
  locked?: boolean;
  /** Tooltip text for locked stickers */
  lockTooltip?: string;
}

const GOLD = '#fbbf24';
const GOLD_GLOW = '0 0 8px rgba(251,191,36,0.6), 0 0 16px rgba(251,191,36,0.3)';

export default function PetSticker({ sticker, species, emoji, petName, size = 64, onClick, locked, lockTooltip }: PetStickerProps) {
  const sprite = useMemo(() => getAnimalById(species), [species]);
  const isThumbnail = size <= 80;
  const scale = isThumbnail ? 1.5 : Math.max(1, Math.round((size * 0.6) / 32));
  const special = sticker.isSpecial || isSpecialSticker(sticker.id);

  return (
    <div
      onClick={locked ? undefined : onClick}
      title={locked ? lockTooltip : undefined}
      className={`relative overflow-hidden flex-shrink-0 group ${
        locked ? 'cursor-default' : onClick ? 'cursor-pointer hover:scale-105 transition-transform' : ''
      }`}
      style={{
        width: size,
        height: size,
        borderRadius: isThumbnail ? 12 : 24,
        background: locked
          ? 'rgba(30,30,40,0.8)'
          : `radial-gradient(circle at 50% 40%, ${sticker.accentColor}30, ${sticker.bgColor})`,
        border: special && !locked
          ? `${isThumbnail ? 2 : 6}px solid ${GOLD}`
          : `${isThumbnail ? 2 : 6}px solid ${locked ? 'rgba(100,100,120,0.3)' : `${sticker.accentColor}60`}`,
        boxShadow: special && !locked ? GOLD_GLOW : undefined,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        imageRendering: 'pixelated' as any,
        filter: locked ? 'grayscale(1) brightness(0.4)' : undefined,
        opacity: locked ? 0.6 : 1,
      }}
    >
      {/* Sparkle overlay for special stickers */}
      {special && !locked && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden" style={{ borderRadius: 'inherit' }}>
          <div className="sticker-sparkle" />
        </div>
      )}

      <div style={{ imageRendering: 'pixelated' as any }}>
        {sprite ? (
          <PixelAnimal sprite={sprite} scale={scale} />
        ) : (
          <span style={{ fontSize: size * 0.35 }}>{emoji}</span>
        )}
      </div>
      {!isThumbnail && (
        <p
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: Math.max(10, size * 0.05),
            fontWeight: 700,
            letterSpacing: '0.08em',
            color: sticker.accentColor,
            textAlign: 'center',
            padding: '0 8px',
            margin: '4px 0 0',
            lineHeight: 1.3,
          }}
        >
          {sticker.caption(petName)}
        </p>
      )}
      {isThumbnail && (
        <span
          style={{
            position: 'absolute',
            bottom: 2,
            fontSize: size * 0.22,
            lineHeight: 1,
          }}
        >
          {sticker.emoji}
        </span>
      )}
      {/* Lock icon overlay */}
      {locked && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Lock className="w-4 h-4 text-muted-foreground/60" />
        </div>
      )}
      {/* Tooltip on hover for locked */}
      {locked && lockTooltip && (
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-background/90 border border-border/50 text-[9px] text-muted-foreground px-2 py-1 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10 font-display tracking-wider">
          {lockTooltip}
        </div>
      )}
    </div>
  );
}

/** Full-screen sticker viewer with share/download */
export function StickerViewer({
  sticker,
  species,
  emoji,
  petName,
  open,
  onClose,
}: {
  sticker: StickerDef;
  species: string;
  emoji: string;
  petName: string;
  open: boolean;
  onClose: () => void;
}) {
  const stickerRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);
  const sprite = useMemo(() => getAnimalById(species), [species]);
  const caption = sticker.caption(petName);
  const special = sticker.isSpecial || isSpecialSticker(sticker.id);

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
    a.download = `${petName || 'pet'}-sticker.png`;
    a.click();
  }, [exportSticker, petName]);

  const handleShare = useCallback(async () => {
    const dataUrl = await exportSticker();
    if (!dataUrl) return;
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `${petName || 'pet'}-sticker.png`, { type: 'image/png' });
      if (navigator.share) {
        await navigator.share({ files: [file], title: caption });
        return;
      }
    } catch { /* fallback */ }
    handleDownload();
  }, [exportSticker, petName, caption, handleDownload]);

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

            <div className="rounded-xl overflow-hidden" style={{ transform: 'scale(0.6)', transformOrigin: 'top center' }}>
              <div
                ref={stickerRef}
                style={{
                  width: 512,
                  height: 512,
                  background: `radial-gradient(circle at 50% 40%, ${sticker.accentColor}30, ${sticker.bgColor})`,
                  border: `8px solid ${special ? GOLD : sticker.accentColor}`,
                  boxShadow: special ? '0 0 20px rgba(251,191,36,0.4)' : undefined,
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
                <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 35%, ${sticker.accentColor}20, transparent 60%)`, pointerEvents: 'none' }} />
                <div style={{ marginBottom: 16, imageRendering: 'pixelated' }}>
                  {sprite ? <PixelAnimal sprite={sprite} scale={12} /> : <span style={{ fontSize: 200 }}>{emoji}</span>}
                </div>
                <p style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 28,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  color: sticker.accentColor,
                  textShadow: `0 0 20px ${sticker.accentColor}60`,
                  textAlign: 'center',
                  padding: '0 24px',
                  margin: 0,
                  lineHeight: 1.3,
                }}>
                  {caption}
                </p>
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

            <div className="flex gap-3 -mt-16">
              <button
                onClick={handleShare}
                disabled={generating}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-display tracking-wider"
                style={{ background: 'rgba(255,255,255,0.08)', border: `1px solid ${sticker.accentColor}50`, color: sticker.accentColor, opacity: generating ? 0.5 : 1 }}
              >
                <Share2 className="w-3.5 h-3.5" /> SHARE
              </button>
              <button
                onClick={handleDownload}
                disabled={generating}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-display tracking-wider"
                style={{ background: 'rgba(255,255,255,0.08)', border: `1px solid ${sticker.accentColor}50`, color: sticker.accentColor, opacity: generating ? 0.5 : 1 }}
              >
                <Download className="w-3.5 h-3.5" /> SAVE
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
