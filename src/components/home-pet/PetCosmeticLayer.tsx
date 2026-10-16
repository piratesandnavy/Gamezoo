import { useMemo } from 'react';
import type { PixelAnimalSprite } from '@/lib/pixel-animals';
import { spriteBounds } from './PetEmotionRig';
import { PET_OVERLAYS, type PetLook } from './pet-cosmetics';

interface Anchors {
  headTop: number; headCx: number; headW: number;
  eyeY: number; eyeCx: number; eyeSpan: number; eyeLeft: number; eyeRight: number;
  neckY: number; faceW: number;
}

const lum = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex?.trim() ?? '');
  if (!m) return 255;
  const n = parseInt(m[1], 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
};

/** Measures each sprite's head and eyes so accessories fit any species. */
export function computeAnchors(sprite: PixelAnimalSprite | null): Anchors {
  const b = spriteBounds(sprite);
  const h = b.maxY - b.minY + 1;
  const fallback: Anchors = {
    headTop: b.minY, headCx: (b.minX + b.maxX + 1) / 2, headW: (b.maxX - b.minX + 1) * 0.7,
    eyeY: b.minY + Math.round(h * 0.3), eyeCx: (b.minX + b.maxX + 1) / 2, eyeSpan: (b.maxX - b.minX + 1) * 0.5,
    eyeLeft: b.minX + Math.round((b.maxX - b.minX) * 0.28), eyeRight: b.maxX - Math.round((b.maxX - b.minX) * 0.28),
    neckY: b.minY + Math.round(h * 0.55), faceW: (b.maxX - b.minX + 1) * 0.7,
  };
  if (!sprite) return fallback;
  const px = sprite.pixels;
  const colorAt = (x: number, y: number) => {
    const c = px[y]?.[x];
    if (!c || c === '0') return null;
    const col = sprite.palette[parseInt(c, 16)];
    return col && col !== 'transparent' ? col : null;
  };
  const headBottom = b.minY + Math.max(3, Math.round(h * 0.5));

  // Head top span: widest row among the first ~4 opaque rows
  let headW = 0, headCx = fallback.headCx;
  for (let y = b.minY; y < Math.min(b.minY + 4, 32); y++) {
    let l = 32, r = -1;
    for (let x = 0; x < 32; x++) if (colorAt(x, y)) { l = Math.min(l, x); r = Math.max(r, x); }
    if (r >= l && r - l + 1 > headW) { headW = r - l + 1; headCx = (l + r + 1) / 2; }
  }
  // Widest row in head region (for face width)
  let faceW = 0, faceCx = headCx;
  for (let y = b.minY; y <= headBottom; y++) {
    let l = 32, r = -1;
    for (let x = 0; x < 32; x++) if (colorAt(x, y)) { l = Math.min(l, x); r = Math.max(r, x); }
    if (r >= l && r - l + 1 > faceW) { faceW = r - l + 1; faceCx = (l + r + 1) / 2; }
  }

  // Eyes: dark pixels enclosed by lighter opaque pixels in the head region
  const eyes: { x: number; y: number }[] = [];
  for (let y = b.minY + 1; y <= headBottom; y++) {
    for (let x = 1; x < 31; x++) {
      const c = colorAt(x, y);
      if (!c || lum(c) > 70) continue;
      const nb = [colorAt(x - 1, y), colorAt(x + 1, y), colorAt(x, y - 1)];
      if (nb.every((n) => n && lum(n) > lum(c) + 40)) eyes.push({ x, y });
    }
  }
  let eyeY = fallback.eyeY, eyeCx = faceCx, eyeSpan = faceW * 0.6;
  let eyeLeft = fallback.eyeLeft, eyeRight = fallback.eyeRight;
  if (eyes.length >= 2) {
    // pick the row cluster with most hits
    const byRow = new Map<number, number[]>();
    eyes.forEach((e) => byRow.set(e.y, [...(byRow.get(e.y) ?? []), e.x]));
    const [row, xs] = [...byRow.entries()].sort((a, b2) => b2[1].length - a[1].length || a[0] - b2[0])[0];
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    if (maxX - minX >= 2) {
      eyeY = row; eyeCx = (minX + maxX + 1) / 2; eyeSpan = maxX - minX + 1;
      eyeLeft = minX;
      eyeRight = maxX;
    }
  }
  return { headTop: b.minY, headCx, headW: Math.max(headW, 3), eyeY, eyeCx, eyeSpan, eyeLeft, eyeRight, neckY: b.minY + Math.round(h * 0.55), faceW: Math.max(faceW, 3) };
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Draws equipped pixel accessories fitted to each sprite's head and eyes. */
export default function PetCosmeticLayer({ sprite, scale, look }: { sprite: PixelAnimalSprite | null; scale: number; look: PetLook }) {
  const a = useMemo(() => computeAnchors(sprite), [sprite]);
  const items = [look.pet_head, look.pet_face].filter(Boolean) as string[];
  if (!items.length) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {items.map((key) => {
        const o = PET_OVERLAYS[key];
        if (!o) return null;
        const w = o.rows[0].length;
        const h = o.rows.length;
        let f: number, left: number, top: number;
        if (o.slot === 'pet_head') {
          f = clamp((a.headW * 0.9) / w, 0.7, 2.4);
          left = a.headCx - (w * f) / 2;
          top = a.headTop - h * f + Math.max(1, f * 0.8);
        } else if (key === 'bandana') {
          // neckerchief: wraps the neck below the head, sized to face width
          f = clamp((a.faceW * 1.05) / w, 0.7, 2.6);
          left = a.headCx - (w * f) / 2;
          top = a.neckY - f * 0.5;
        } else {
          // lenses (row 1) cover both eyes with a 1px margin each side
          f = clamp((a.eyeSpan + 3) / w, 0.7, 2.6);
          left = a.eyeCx - (w * f) / 2;
          top = a.eyeY - 1.5 * f + 0.5;
        }
        return (
          <svg
            key={key}
            width={w * f * scale}
            height={h * f * scale}
            viewBox={`0 0 ${w} ${h}`}
            shapeRendering="crispEdges"
            style={{ position: 'absolute', left: left * scale, top: top * scale, filter: 'drop-shadow(0 0 3px hsl(var(--primary) / 0.6))' }}
          >
            {o.rows.flatMap((row, y) =>
              [...row].map((ch, x) =>
                o.palette[ch] ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={o.palette[ch]} /> : null,
              ),
            )}
          </svg>
        );
      })}
    </div>
  );
}
