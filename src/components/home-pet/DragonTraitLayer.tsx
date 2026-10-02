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

interface Props { sprite: PixelAnimalSprite | null; size: number; progress: number; layer: 'back' | 'front' }

/** Pixel dragon mutations that grow onto any species as Dragon DNA climbs. */
export default function DragonTraitLayer({ sprite, size, progress, layer }: Props) {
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
  const hx = Math.round(a.headCx), ht = a.headTop, half = Math.max(2, Math.round(a.headW / 3));
  const ex = Math.round(a.eyeCx), ey = a.eyeY, es = Math.max(2, Math.round(a.eyeSpan / 2));
  const wy = Math.round(a.neckY);

  const pop = { initial: { scale: 0, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { type: 'spring' as const, stiffness: 260, damping: 14 } };

  if (layer === 'back') {
    if (!has('wings')) return null;
    return (
      <svg viewBox="-8 -8 48 48" width={size * 1.5} height={size * 1.5} shapeRendering="crispEdges" aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 -translate-x-1/2 -translate-y-1/2">
        {[-1, 1].map((d) => (
          <motion.g key={d} style={{ transformOrigin: `${d < 0 ? b.minX : b.maxX}px ${wy}px` }}
            animate={{ rotate: [0, d * -12, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}>
            {[0, 1, 2, 3, 4].map((i) => {
              const x0 = d < 0 ? b.minX - 1 - i * 2 : b.maxX + 1 + i * 2;
              const h = 7 - i;
              return <rect key={i} x={d < 0 ? x0 - 1 : x0} y={wy - h - i} width={2} height={h} fill={WING} opacity={0.85 - i * 0.1} />;
            })}
            <rect x={d < 0 ? b.minX - 11 : b.maxX + 1} y={wy - 1} width={10} height={1} fill={GLOW} />
          </motion.g>
        ))}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" width={size} height={size} shapeRendering="crispEdges" aria-label={`Dragon traits: ${traits.join(', ')}`}
      className="pointer-events-none absolute inset-0 z-20 overflow-visible drop-shadow-[0_0_3px_hsl(var(--primary)/0.8)]">
      {has('horns') && (
        <motion.g {...pop} style={{ transformOrigin: `${hx}px ${ht}px` }}>
          {[-1, 1].map((d) => {
            // Swept-back draconic horn: thick base, curving outward and up, hooked tip
            const bx = hx + d * half;
            const px = (dx: number) => (d > 0 ? bx + dx : bx - dx - 1);
            const main: [number, number][] = [
              [0, 0], [1, 0],           // base
              [0, 1], [1, 1],           // thick lower shaft
              [1, 2], [2, 2],           // sweep outward
              [2, 3], [3, 3],
              [3, 4], [4, 4],
              [4, 5],                   // curl
            ];
            const tip: [number, number][] = [[5, 5], [5, 6]]; // hooked dark tip
            const tine: [number, number][] = [[0, 2], [1, 3]]; // smaller inner tine (satanic fork)
            return (
              <g key={d}>
                <g fill={HORN}>
                  {main.map(([dx, dy], i) => (
                    <rect key={i} x={px(dx)} y={ht - 1 - dy} width={1} height={1} />
                  ))}
                  {tine.map(([dx, dy], i) => (
                    <rect key={`t${i}`} x={px(dx)} y={ht - 1 - dy} width={1} height={1} opacity={0.85} />
                  ))}
                </g>
                <g fill={GLOW}>
                  {tip.map(([dx, dy], i) => (
                    <rect key={`p${i}`} x={px(dx)} y={ht - 1 - dy} width={1} height={1} />
                  ))}
                </g>
              </g>
            );
          })}
        </motion.g>
      )}
      {has('eyes') && (
        <motion.g {...pop} style={{ transformOrigin: `${ex}px ${ey}px` }}>
          {[-1, 1].map((d) => {
            const x = d < 0 ? ex - es - 1 : ex + es;
            return (
              <g key={d}>
                <rect x={x} y={ey - 1} width={1} height={2} fill={HORN} />
                <motion.rect x={x} y={ey - 1} width={1} height={2} fill="hsl(var(--background))"
                  animate={{ scaleX: [0.35, 0.35, 1, 0.35] }} transition={{ duration: 3, repeat: Infinity }}
                  style={{ transformOrigin: `${x + 0.5}px ${ey}px` }} />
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
