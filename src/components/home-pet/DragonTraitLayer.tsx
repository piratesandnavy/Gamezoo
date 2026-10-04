import { useMemo } from 'react';
import { motion } from 'framer-motion';
import type { PixelAnimalSprite } from '@/lib/pixel-animals';
import { computeAnchors } from './PetCosmeticLayer';
import { spriteBounds } from './PetEmotionRig';

/** Dragon DNA thresholds at which each trait slots in (100% = full Celestial Wyrm). */
export const DRAGON_TRAIT_STAGES = [
  { at: 20, id: 'horns', label: 'Horns' },
  { at: 40, id: 'eyes', label: 'Slit eyes' },
  { at: 60, id: 'spines', label: 'Spines' },
  { at: 80, id: 'wings', label: 'Wings' },
] as const;

export function unlockedDragonTraits(progress: number) {
  return DRAGON_TRAIT_STAGES.filter((s) => progress >= s.at).map((s) => s.id);
}

const HORN = 'hsl(var(--neon-yellow))';
const GLOW = 'hsl(var(--primary))';
const WING = 'hsl(var(--secondary))';

interface Props {
  sprite: PixelAnimalSprite | null;
  size: number;
  progress: number;
  layer: 'back' | 'front';
  suppressEyes?: boolean;
}

/** Pixel dragon mutations that grow onto any species as Dragon DNA climbs. */
export default function DragonTraitLayer({ sprite, size, progress, layer, suppressEyes = false }: Props) {
  const traits = unlockedDragonTraits(progress);
  const a = useMemo(() => computeAnchors(sprite), [sprite]);
  const b = useMemo(() => spriteBounds(sprite), [sprite]);

  // Top profile of the body behind the head, for the spine ridge
  const ridge = useMemo(() => {
    if (!sprite) return [] as { x: number; y: number }[];
    const out: { x: number; y: number }[] = [];
    const startX = Math.round(a.headCx + a.headW / 2) + 1;
    for (let x = startX; x <= b.maxX - 1; x += 2) {
      for (let y = 0; y < 32; y++) {
        const c = sprite.pixels[y]?.[x];
        const col = c && c !== '0' ? sprite.palette[parseInt(c, 16)] : null;
        if (col && col !== 'transparent') { out.push({ x, y }); break; }
      }
    }
    return out.slice(0, 5);
  }, [sprite, a, b]);

  if (!sprite || traits.length === 0) return null;
  const has = (t: string) => traits.includes(t as any);
  const visibleTraits = suppressEyes ? traits.filter((trait) => trait !== 'eyes') : traits;
  const hx = Math.round(a.headCx), ht = a.headTop;
  const hornInset = Math.max(3, Math.round(a.headW * 0.28));
  const ey = a.eyeY;
  const wy = Math.round(a.neckY + 1);

  const pop = { initial: { scale: 0, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: 'spring' as const, stiffness: 260, damping: 14 } };

  if (layer === 'back') {
    if (!has('wings')) return null;
    return (
      <svg viewBox="-8 -8 48 48" width={size * 1.5} height={size * 1.5} shapeRendering="crispEdges" aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 -translate-x-1/2 -translate-y-1/2">
        {[-1, 1].map((d) => {
          const rootX = d < 0 ? b.minX + 1 : b.maxX;
          const outerX = rootX + d * 10;
          const sweepX = rootX + d * 7;
          return (
            <motion.g key={d} style={{ transformOrigin: `${rootX}px ${wy}px` }}
              animate={{ rotate: [d * 2, d * -7, d * 2] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut', delay: d > 0 ? 0.08 : 0 }}>
              {/* Shoulder-rooted, swept-back bat wing; the far edge folds toward the flank. */}
              <path d={`M ${rootX} ${wy} L ${rootX + d * 3} ${wy - 6} L ${outerX} ${wy - 8} L ${sweepX} ${wy - 2} L ${rootX + d * 9} ${wy + 3} L ${rootX + d * 4} ${wy + 1} Z`} fill={WING} opacity="0.82" />
              <path d={`M ${rootX} ${wy} L ${rootX + d * 3} ${wy - 6} L ${outerX} ${wy - 8} M ${rootX} ${wy} L ${sweepX} ${wy - 2} M ${rootX} ${wy} L ${rootX + d * 9} ${wy + 3}`} fill="none" stroke={GLOW} strokeWidth="1" />
              <rect x={d < 0 ? rootX - 2 : rootX} y={wy - 1} width={2} height={3} fill={WING} />
            </motion.g>
          );
        })}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" width={size} height={size} shapeRendering="crispEdges" aria-label={`Dragon traits: ${visibleTraits.join(', ')}`}
      className="pointer-events-none absolute inset-0 z-20 overflow-visible drop-shadow-[0_0_3px_hsl(var(--primary)/0.8)]">
      {has('horns') && (
        <motion.g {...pop} style={{ transformOrigin: `${hx}px ${ht}px` }}>
          {[-1, 1].map((d) => {
            // Swept-back draconic horn: thick base, curving outward and up, hooked tip
            const bx = hx + d * hornInset;
            const px = (dx: number) => (d > 0 ? bx + dx : bx - dx - 1);
            const main: [number, number][] = [
              [0, -1], [1, -1],         // base overlaps the crown so it feels attached
              [0, 0], [1, 0],
              [1, 1], [2, 1],
              [2, 2], [3, 2],
              [3, 3], [4, 3],
            ];
            const tip: [number, number][] = [[4, 4], [5, 4]];
            return (
              <g key={d}>
                <g fill={HORN}>
                  {main.map(([dx, dy], i) => (
                    <rect key={i} x={px(dx)} y={ht - dy} width={1} height={1} />
                  ))}
                </g>
                <g fill={GLOW}>
                  {tip.map(([dx, dy], i) => (
                    <rect key={`p${i}`} x={px(dx)} y={ht - dy} width={1} height={1} />
                  ))}
                </g>
              </g>
            );
          })}
        </motion.g>
      )}
      {has('eyes') && !suppressEyes && (
        <motion.g {...pop} style={{ transformOrigin: `${a.eyeCx}px ${ey}px` }}>
          {[a.eyeLeft, a.eyeRight].map((x) => {
            return (
              <g key={x}>
                <rect x={x - 1} y={ey - 1} width={3} height={3} fill={HORN} opacity="0.82" />
                <rect x={x} y={ey - 1} width={1} height={3} fill="hsl(var(--foreground))" opacity="0.9" />
                <motion.rect x={x} y={ey} width={1} height={2} fill="hsl(var(--background))"
                  animate={{ scaleX: [0.35, 0.35, 1, 0.35] }} transition={{ duration: 3, repeat: Infinity }}
                  style={{ transformOrigin: `${x + 0.5}px ${ey + 1}px` }} />
              </g>
            );
          })}
        </motion.g>
      )}
      {has('spines') && ridge.map((p, i) => (
        <motion.g key={i} {...pop} transition={{ ...pop.transition, delay: i * 0.06 }} fill={GLOW}>
          <rect x={p.x} y={p.y - 1} width={1} height={1} />
          <rect x={p.x} y={p.y - 2} width={1} height={1} opacity={0.7} />
        </motion.g>
      ))}
    </svg>
  );
}
