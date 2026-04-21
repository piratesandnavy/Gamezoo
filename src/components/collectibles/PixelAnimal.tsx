import React, { useRef, useEffect, useState } from 'react';
import { PixelAnimalSprite } from '@/lib/pixel-animals';

interface PixelAnimalProps {
  sprite: PixelAnimalSprite;
  scale?: number;
  className?: string;
  /** Mood key — when sprite has `moodSheets[mood]`, plays that animation. */
  mood?: string | null;
  /** Disable two-frame / mood-sheet animation (e.g. when used as a static thumbnail). */
  staticOnly?: boolean;
}

function paintPixels(
  canvas: HTMLCanvasElement,
  palette: string[],
  pixels: string[],
) {
  const size = 32;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);
  for (let y = 0; y < pixels.length; y++) {
    const row = pixels[y];
    for (let x = 0; x < row.length; x++) {
      const idx = parseInt(row[x], 16);
      if (idx === 0) continue;
      const color = palette[idx];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

const PixelAnimal: React.FC<PixelAnimalProps> = ({
  sprite, scale = 4, className = '', mood = null, staticOnly = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const altCanvasRef = useRef<HTMLCanvasElement>(null);
  const [moodFrame, setMoodFrame] = useState(0);

  // Tier-3: pick mood sheet if present
  const moodSheet =
    !staticOnly && mood && sprite.moodSheets && sprite.moodSheets[mood]
      ? sprite.moodSheets[mood]
      : null;

  // Tier-2: alt frame for blink/swap
  const hasAlt = !staticOnly && Array.isArray(sprite.framesAlt) && sprite.framesAlt.length > 0;

  // Paint base frame (or current mood-sheet frame)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pixels = moodSheet ? moodSheet[moodFrame % moodSheet.length] : sprite.pixels;
    paintPixels(canvas, sprite.palette, pixels);
  }, [sprite, moodSheet, moodFrame]);

  // Paint Tier-2 alt frame
  useEffect(() => {
    if (!hasAlt) return;
    const canvas = altCanvasRef.current;
    if (!canvas) return;
    paintPixels(canvas, sprite.palette, sprite.framesAlt!);
  }, [sprite, hasAlt]);

  // Tier-3: cycle mood-sheet frames
  useEffect(() => {
    if (!moodSheet) return;
    const id = setInterval(() => {
      setMoodFrame((f) => (f + 1) % moodSheet.length);
    }, 180); // ~5.5fps idle cycle
    return () => clearInterval(id);
  }, [moodSheet]);

  const baseStyle: React.CSSProperties = {
    width: 32 * scale,
    height: 32 * scale,
    imageRendering: 'pixelated',
  };

  // Tier-2: render two stacked canvases that crossfade with CSS
  if (hasAlt && !moodSheet) {
    return (
      <div className={`relative ${className}`} style={baseStyle}>
        <canvas
          ref={canvasRef}
          className="absolute inset-0"
          style={{
            ...baseStyle,
            animation: 'pet-anim-twoframe 0.8s steps(2) infinite',
          }}
        />
        <canvas
          ref={altCanvasRef}
          className="absolute inset-0"
          style={{
            ...baseStyle,
            animation: 'pet-anim-twoframe-alt 0.8s steps(2) infinite',
          }}
        />
      </div>
    );
  }

  // Tier-1 / Tier-3: single canvas
  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={baseStyle}
    />
  );
};

export default PixelAnimal;
