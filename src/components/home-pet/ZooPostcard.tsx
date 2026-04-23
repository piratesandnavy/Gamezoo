import { useRef, useState } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { Share2, X, Download } from 'lucide-react';
import { toPng } from 'html-to-image';
import PixelAnimal from '@/components/collectibles/PixelAnimal';
import { getAnimalById } from '@/lib/pixel-animals';
import { toast } from 'sonner';

interface ZooPostcardProps {
  open: boolean;
  onClose: () => void;
  petName: string;
  petEmoji: string;
  petSpecies?: string;
  petRarity?: string;
  message: string;
  onMarkRead: () => void;
}

const RARITY_STAMP: Record<string, { label: string; bg: string; fg: string }> = {
  common:    { label: 'COMMON',    bg: 'hsl(var(--muted))',     fg: 'hsl(var(--muted-foreground))' },
  uncommon:  { label: 'UNCOMMON',  bg: 'hsl(142 70% 45%)',      fg: 'hsl(0 0% 100%)' },
  rare:      { label: 'RARE',      bg: 'hsl(217 90% 55%)',      fg: 'hsl(0 0% 100%)' },
  epic:      { label: 'EPIC',      bg: 'hsl(280 75% 55%)',      fg: 'hsl(0 0% 100%)' },
  legendary: { label: 'LEGENDARY', bg: 'hsl(38 92% 55%)',       fg: 'hsl(20 14% 10%)' },
};

export default function ZooPostcard({
  open, onClose, petName, petEmoji, petSpecies = '', petRarity = 'common', message, onMarkRead,
}: ZooPostcardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [sharing, setSharing] = useState(false);
  const sprite = petSpecies ? getAnimalById(petSpecies) : undefined;
  const stamp = RARITY_STAMP[petRarity] || RARITY_STAMP.common;
  const dateStr = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();

  const handleClose = () => {
    onMarkRead();
    onClose();
  };

  const handleShare = async () => {
    if (!cardRef.current) return;
    setSharing(true);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 3, cacheBust: true, backgroundColor: '#fdf6e3' });
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], `${petName}-postcard.png`, { type: 'image/png' });

      if (navigator.share && (navigator.canShare?.({ files: [file] }) ?? false)) {
        await navigator.share({
          files: [file],
          title: `Postcard from ${petName}`,
          text: `${petName} sent me a postcard from the GameZoo Shelter 🐾`,
        });
      } else {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `${petName}-postcard.png`;
        a.click();
        toast.success('Postcard saved!');
      }
    } catch (err) {
      console.error(err);
      toast.error('Could not share postcard');
    } finally {
      setSharing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-md p-0 overflow-visible bg-transparent border-0 shadow-none">
        <motion.div
          initial={{ rotate: -8, scale: 0.85, opacity: 0 }}
          animate={{ rotate: -2, scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 220, damping: 18 }}
          className="relative"
        >
          {/* Postcard body */}
          <div
            ref={cardRef}
            className="relative aspect-[5/3.2] w-full overflow-hidden rounded-md shadow-2xl"
            style={{
              background:
                'repeating-linear-gradient(135deg, hsl(38 50% 92%) 0px, hsl(38 50% 92%) 14px, hsl(38 45% 88%) 14px, hsl(38 45% 88%) 28px)',
              boxShadow:
                '0 25px 50px -12px hsl(20 14% 4% / 0.6), inset 0 0 0 1px hsl(38 30% 70% / 0.4), inset 0 0 60px hsl(38 45% 80% / 0.3)',
            }}
          >
            {/* Aged paper inner overlay */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at 30% 20%, hsl(38 60% 96% / 0.4), transparent 70%), radial-gradient(ellipse at 80% 90%, hsl(20 30% 60% / 0.15), transparent 60%)',
              }}
            />

            {/* GameZoo Shelter header strip */}
            <div
              className="absolute top-0 left-0 right-0 flex items-center justify-between px-3 py-1.5 border-b border-dashed"
              style={{ borderColor: 'hsl(20 30% 50% / 0.4)', background: 'hsl(38 45% 88% / 0.5)' }}
            >
              <span className="text-[8px] font-mono tracking-[0.2em]" style={{ color: 'hsl(20 25% 30%)' }}>
                GAMEZOO • SHELTER
              </span>
              <span className="text-[8px] font-mono tracking-[0.2em]" style={{ color: 'hsl(20 25% 30%)' }}>
                POSTCARD · No. {petName.slice(0, 3).toUpperCase()}
              </span>
            </div>

            {/* Two-column layout */}
            <div className="absolute inset-0 pt-6 pb-3 px-4 flex gap-3">
              {/* LEFT: pixel pet + caption */}
              <div className="flex flex-col items-center justify-center w-[38%] gap-1.5">
                <div
                  className="relative p-2 rounded-sm"
                  style={{
                    background: 'hsl(38 60% 96%)',
                    boxShadow: 'inset 0 0 0 1px hsl(20 30% 50% / 0.3), 2px 2px 0 hsl(20 30% 30% / 0.15)',
                  }}
                >
                  {sprite ? (
                    <PixelAnimal sprite={sprite} scale={3} staticOnly />
                  ) : (
                    <div className="w-[96px] h-[96px] flex items-center justify-center text-5xl">{petEmoji}</div>
                  )}
                </div>
                <p
                  className="text-[9px] font-mono tracking-[0.15em] text-center"
                  style={{ color: 'hsl(20 25% 25%)' }}
                >
                  WISH YOU WERE HERE
                </p>
                <p
                  className="font-display text-[11px] tracking-wider text-center"
                  style={{ color: 'hsl(20 30% 20%)' }}
                >
                  {petName.toUpperCase()}
                </p>
              </div>

              {/* Vertical divider */}
              <div className="w-px self-stretch" style={{ background: 'hsl(20 30% 50% / 0.35)' }} />

              {/* RIGHT: handwritten message + stamp + postmark */}
              <div className="flex-1 flex flex-col relative pr-1">
                {/* Stamp */}
                <div className="self-end mb-1">
                  <div
                    className="px-2 py-1 text-[8px] font-mono tracking-[0.15em] rounded-sm"
                    style={{
                      background: stamp.bg,
                      color: stamp.fg,
                      boxShadow: '0 0 0 2px hsl(38 50% 92%), 0 0 0 3px hsl(20 30% 50% / 0.5), 1px 1px 0 hsl(20 30% 30% / 0.2)',
                      backgroundImage:
                        'radial-gradient(circle, transparent 1px, transparent 2px), repeating-linear-gradient(0deg, transparent 0 3px, hsl(0 0% 0% / 0.05) 3px 4px)',
                    }}
                  >
                    {stamp.label}
                  </div>
                </div>

                {/* Postmark */}
                <div
                  className="absolute top-7 right-0 rotate-12 opacity-60 pointer-events-none"
                  style={{
                    border: '1.5px solid hsl(0 70% 35%)',
                    color: 'hsl(0 70% 35%)',
                    borderRadius: '50%',
                    width: 56,
                    height: 56,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'column',
                    fontFamily: 'monospace',
                    fontSize: 7,
                    letterSpacing: '0.1em',
                  }}
                >
                  <span>SHELTER</span>
                  <span style={{ borderTop: '1px solid currentColor', borderBottom: '1px solid currentColor', padding: '1px 4px', margin: '1px 0' }}>
                    {dateStr.split(' ')[0]}
                  </span>
                  <span>{dateStr.split(' ')[2]}</span>
                </div>

                {/* Message lines (notebook-ruled) */}
                <div
                  className="flex-1 mt-1 pr-2 overflow-hidden"
                  style={{
                    backgroundImage: 'repeating-linear-gradient(transparent 0 14px, hsl(20 30% 50% / 0.2) 14px 15px)',
                    backgroundPosition: '0 4px',
                  }}
                >
                  <p
                    className="text-[11px] leading-[15px] italic"
                    style={{
                      color: 'hsl(220 50% 25%)',
                      fontFamily: '"Caveat", "Bradley Hand", "Comic Sans MS", cursive',
                      letterSpacing: '0.01em',
                    }}
                  >
                    {message}
                  </p>
                  <p
                    className="text-right text-[11px] mt-1 italic"
                    style={{
                      color: 'hsl(220 50% 25%)',
                      fontFamily: '"Caveat", "Bradley Hand", cursive',
                    }}
                  >
                    — {petName} 🐾
                  </p>
                </div>
              </div>
            </div>

            {/* Torn-edge bottom accent */}
            <div
              className="absolute bottom-0 left-0 right-0 h-1.5 pointer-events-none"
              style={{
                background:
                  'repeating-linear-gradient(90deg, hsl(20 30% 50% / 0.3) 0 4px, transparent 4px 8px)',
              }}
            />
          </div>

          {/* Action buttons (outside the card so they don't show in shared image) */}
          <div className="mt-4 flex gap-2 justify-center">
            <Button
              variant="outline"
              size="sm"
              onClick={handleShare}
              disabled={sharing}
              className="font-display tracking-wider text-xs gap-2"
            >
              {sharing ? (
                <Download className="w-3.5 h-3.5 animate-pulse" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              {sharing ? 'Saving…' : 'Share'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleClose}
              className="font-display tracking-wider text-xs gap-2"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </Button>
          </div>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
