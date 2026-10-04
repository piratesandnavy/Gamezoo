import { useMemo } from 'react';
import { motion } from 'framer-motion';
import type { PixelAnimalSprite } from '@/lib/pixel-animals';
import type { ExpressionVisuals } from './pet-expression';

interface PetEmotionRigProps {
  sprite: PixelAnimalSprite | null;
  /** Rendered pixel size of the sprite (32 * scale) */
  size: number;
  expression: ExpressionVisuals;
}

interface Bounds { minX: number; maxX: number; minY: number; maxY: number }

export function spriteBounds(sprite: PixelAnimalSprite | null): Bounds {
  if (!sprite) return { minX: 6, maxX: 26, minY: 4, maxY: 28 };
  let minX = 32, maxX = 0, minY = 32, maxY = 0;
  sprite.pixels.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '0') continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  });
  if (minX > maxX) return { minX: 6, maxX: 26, minY: 4, maxY: 28 };
  return { minX, maxX, minY, maxY };
}

/**
 * Overlay "emotion rig" that sits on top of the 32x32 pixel sprite.
 * It never repaints the animal itself — it anchors readable mood cues
 * (blush, sweat, Zzz, speed lines, embers, hearts) to the sprite's
 * opaque bounding box so every species reads correctly.
 */
export default function PetEmotionRig({ sprite, size, expression }: PetEmotionRigProps) {
  const b = useMemo(() => spriteBounds(sprite), [sprite]);
  const u = size / 32; // one sprite pixel in screen px
  const px = (n: number) => n * u;

  const headY = b.minY + (b.maxY - b.minY) * 0.3;
  const dot = Math.max(2, Math.round(u * 2));

  return (
    <div className="pointer-events-none absolute inset-0" style={{ width: size, height: size }} aria-hidden>
      {/* Blush cheeks */}
      {expression.blush && [b.minX + 1, b.maxX - 2].map((x, i) => (
        <motion.span
          key={`blush-${i}`}
          className="absolute rounded-full"
          style={{
            left: px(x), top: px(headY + 2),
            width: dot * 1.4, height: dot,
            background: 'rgba(255,120,170,0.75)',
          }}
          animate={{ opacity: [0.5, 0.9, 0.5] }}
          transition={{ duration: 2.4, repeat: Infinity }}
        />
      ))}

      {/* Sleep Zzz */}
      {expression.sleepZ && ['z', 'Z', 'z'].map((ch, i) => (
        <motion.span
          key={`z-${i}`}
          className="absolute font-display text-primary"
          style={{ left: px(b.maxX - 2 + i), top: px(b.minY - 1), fontSize: Math.max(8, u * 4) }}
          animate={{ y: [0, -px(6)], opacity: [0, 1, 0], x: [0, px(2)] }}
          transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.6 }}
        >
          {ch}
        </motion.span>
      ))}

      {/* Speed lines */}
      {expression.speedLines && [0, 1, 2].map((i) => (
        <motion.span
          key={`speed-${i}`}
          className="absolute rounded-full"
          style={{
            left: px(b.minX - 4), top: px(headY + i * 3),
            width: px(5), height: Math.max(1, u),
            background: 'hsl(var(--neon-yellow, 45 100% 55%))',
            opacity: 0.8,
          }}
          animate={{ x: [0, px(4)], opacity: [0, 0.9, 0] }}
          transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}

      {/* Embers */}
      {expression.embers && [0, 1, 2, 3].map((i) => (
        <motion.span
          key={`ember-${i}`}
          className="absolute rounded-full"
          style={{
            left: px(b.minX + i * ((b.maxX - b.minX) / 4)), top: px(b.maxY - 2),
            width: dot, height: dot,
            background: 'rgba(255,110,40,0.9)',
            boxShadow: '0 0 6px rgba(255,90,20,0.8)',
          }}
          animate={{ y: [0, -px(8)], opacity: [0, 1, 0], scale: [0.6, 1, 0.4] }}
          transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.3 }}
        />
      ))}

      {/* Hearts */}
      {expression.hearts && [0, 1].map((i) => (
        <motion.span
          key={`heart-${i}`}
          className="absolute"
          style={{ left: px(b.minX + i * 8), top: px(b.minY - 1), fontSize: Math.max(8, u * 4) }}
          animate={{ y: [0, -px(8)], opacity: [0, 1, 0] }}
          transition={{ duration: 2.6, repeat: Infinity, delay: i * 1.1 }}
        >
          ♥
        </motion.span>
      ))}

      {/* Giggle squint: eyes squeezed into > < lines */}
      {expression.squint && [0, 1].map((i) => {
        const cx = b.minX + (b.maxX - b.minX) * (i === 0 ? 0.32 : 0.62);
        return (
          <span
            key={`sq-${i}`}
            className="absolute font-display font-bold text-background"
            style={{ left: px(cx), top: px(headY - 1.5), fontSize: Math.max(8, u * 4), lineHeight: 1, textShadow: '0 0 1px hsl(var(--foreground))' }}
          >
            {i === 0 ? '>' : '<'}
          </span>
        );
      })}

      {/* Stink lines (grubby) — wavy rising squiggles, no droplets */}
      {expression.stink && [0, 1, 2].map((i) => (
        <motion.span
          key={`stink-${i}`}
          className="absolute font-display text-muted-foreground"
          style={{ left: px(b.minX + 2 + i * ((b.maxX - b.minX - 4) / 2)), top: px(b.minY - 2), fontSize: Math.max(9, u * 4.5), opacity: 0.7 }}
          animate={{ y: [0, -px(7)], opacity: [0, 0.75, 0], rotate: [-8, 8, -8] }}
          transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.5 }}
        >
          ~
        </motion.span>
      ))}

      {/* Focus sparkles */}
      {expression.sparkles && [0, 1, 2].map((i) => (
        <motion.span
          key={`sp-${i}`}
          className="absolute text-primary"
          style={{
            left: px(b.minX + i * ((b.maxX - b.minX) / 2.4)),
            top: px(b.minY - 2 + (i % 2)),
            fontSize: Math.max(7, u * 3.4),
          }}
          animate={{ opacity: [0, 1, 0], scale: [0.6, 1.1, 0.6] }}
          transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.5 }}
        >
          ✦
        </motion.span>
      ))}
    </div>
  );
}
