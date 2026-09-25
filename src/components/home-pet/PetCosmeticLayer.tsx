import type { PixelAnimalSprite } from '@/lib/pixel-animals';
import { spriteBounds } from './PetEmotionRig';
import { PET_OVERLAYS, type PetLook } from './pet-cosmetics';

/** Draws equipped pixel accessories anchored to the sprite's opaque bounds. */
export default function PetCosmeticLayer({ sprite, scale, look }: { sprite: PixelAnimalSprite | null; scale: number; look: PetLook }) {
  const b = spriteBounds(sprite);
  const cx = (b.minX + b.maxX + 1) / 2;
  const items = Object.values(look).filter(Boolean) as string[];
  if (!items.length) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {items.map((key) => {
        const o = PET_OVERLAYS[key];
        if (!o) return null;
        const w = o.rows[0].length;
        const h = o.rows.length;
        const top = o.slot === 'pet_head'
          ? b.minY - h + 1
          : b.minY + Math.round((b.maxY - b.minY) * 0.25);
        const left = Math.round(cx - w / 2);
        return (
          <svg
            key={key}
            width={w * scale}
            height={h * scale}
            viewBox={`0 0 ${w} ${h}`}
            shapeRendering="crispEdges"
            style={{ position: 'absolute', left: left * scale, top: top * scale, filter: 'drop-shadow(0 0 3px hsl(var(--primary) / 0.6))' }}
          >
            {o.rows.flatMap((row, y) =>
              [...row].map((ch, x) =>
                o.palette[ch] ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={o.palette[ch]} /> : null,
              ),
            )}
          </svg>
        );
      })}
    </div>
  );
}
