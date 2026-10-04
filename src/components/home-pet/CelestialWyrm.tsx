import { useEffect, useRef } from 'react';
import type { PixelAnimalSprite } from '@/lib/pixel-animals';

const RES = 96; // low-res buffer, upscaled crisp

const hexToRgb = (h: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h?.trim() ?? '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [n >> 16, (n >> 8) & 255, n & 255] as const;
};
const shade = (c: readonly number[], f: number) =>
  `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)))).join(',')})`;

/** Picks the pet's most-used saturated colour so the wyrm inherits its heritage. */
function heritageColor(sprite: PixelAnimalSprite | null): readonly number[] {
  if (!sprite) return [0, 229, 255];
  const counts = new Map<number, number>();
  sprite.pixels.forEach((row) => [...row].forEach((ch) => {
    const i = parseInt(ch, 16);
    if (i) counts.set(i, (counts.get(i) ?? 0) + 1);
  }));
  let best: readonly number[] = [0, 229, 255], score = -1;
  counts.forEach((n, i) => {
    const rgb = hexToRgb(sprite.palette[i]);
    if (!rgb) return;
    const sat = Math.max(...rgb) - Math.min(...rgb);
    const lum = (rgb[0] + rgb[1] + rgb[2]) / 3;
    if (lum < 50) return;
    const s = n * (sat + 20);
    if (s > score) { score = s; best = rgb; }
  });
  return best;
}

interface Props { sprite: PixelAnimalSprite | null; size: number; rippleKey?: number }

/**
 * Eastern Celestial Wyrm — a serpentine pixel dragon with a segmented spine
 * that undulates on a travelling sine wave. Coloured from the pet's palette.
 */
export default function CelestialWyrm({ sprite, size, rippleKey = 0 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ripple = useRef(0);

  useEffect(() => { if (rippleKey) ripple.current = 1; }, [rippleKey]);

  useEffect(() => {
    const cvs = ref.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d')!;
    cvs.width = RES; cvs.height = RES;
    const base = heritageColor(sprite);
    const body = shade(base, 1), dark = shade(base, 0.55), belly = shade(base, 1.55), glow = shade(base, 1.3);
    const gold = '#ffd54a';
    const motes = Array.from({ length: 14 }, () => ({ x: Math.random() * RES, y: Math.random() * RES, s: 0.1 + Math.random() * 0.25 }));
    let raf = 0;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();

    const draw = (now: number) => {
      const t = reduce ? 0 : (now - start) / 1000;
      ripple.current = Math.max(0, ripple.current - 0.02);
      const amp = 7 + ripple.current * 8;
      ctx.clearRect(0, 0, RES, RES);

      // celestial motes
      motes.forEach((m) => {
        m.y -= m.s; if (m.y < 0) { m.y = RES; m.x = Math.random() * RES; }
        ctx.fillStyle = Math.sin(t * 3 + m.x) > 0 ? glow : gold;
        ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
      });

      // spine: tail (s=0, lower-left) sweeps behind the pet and rises to head (upper-right)
      const N = 34;
      const pts: { x: number; y: number; r: number }[] = [];
      for (let i = 0; i <= N; i++) {
        const s = i / N;
        const x = 10 + s * 70;
        const lift = s > 0.7 ? (s - 0.7) / 0.3 : 0;
        const y = 62 - lift * lift * 38 + Math.sin(s * Math.PI * 2.4 - t * 2.2) * amp * (1 - lift * 0.7);
        const r = 1.2 + Math.sin(Math.min(1, s * 1.15) * Math.PI * 0.9) * 4.2;
        pts.push({ x, y, r });
      }

      // bat-like dragon wings: membrane fan between finger struts, both sides visible
      const wa = pts[Math.round(N * 0.62)];
      const flap = Math.sin(t * 4.2);                 // wingbeat phase
      const flap2 = Math.sin(t * 4.2 - 0.9);          // far wing lags for depth
      const wingC = '#e040a0', membrane = shade(base, 1.4), bone = dark;
      const drawWing = (phase: number, back: boolean) => {
        const lift = phase * 5;                       // tips rise/fall with the beat
        const spread = 14 + phase * 2;                // wings open on the downstroke
        const ax = Math.round(wa.x), ay = Math.round(wa.y - wa.r - 1);
        ctx.globalAlpha = back ? 0.55 : 1;
        // membrane: columns fan backward from the shoulder, tapering to the tips
        for (let i = 0; i < 6; i++) {
          const fx = ax + 1 - i * 2;                  // finger strut x positions
          const reach = Math.round(spread - i * 1.9); // each finger shorter than the last
          if (reach < 2) continue;
          const droop = Math.round(lift * (i / 5));
          ctx.fillStyle = membrane;
          ctx.fillRect(fx, ay - reach + droop, 2, reach);
        }
        // finger bones along the top edge of the membrane
        ctx.fillStyle = bone;
        for (let i = 0; i < 6; i++) {
          const fx = ax + 1 - i * 2;
          const reach = Math.round(spread - i * 1.9);
          if (reach < 2) continue;
          ctx.fillRect(fx, ay - reach + Math.round(lift * (i / 5)), 2, 1);
        }
        // magenta leading edge + wingtip claw
        ctx.fillStyle = wingC;
        ctx.fillRect(ax - 1, ay - Math.round(spread) + Math.round(lift), 2, 2);
        ctx.fillRect(ax + 1, ay - Math.round(spread) + Math.round(lift) + 1, 1, Math.round(spread) - 2);
        ctx.globalAlpha = 1;
      };
      drawWing(flap2, true);   // far wing, dimmer, behind the body
      drawWing(flap, false);   // near wing, full colour

      // outline pass then fill pass for a crisp pixel edge
      pts.forEach((p) => { ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 1, 0, Math.PI * 2); ctx.fill(); });
      pts.forEach((p, i) => {
        ctx.fillStyle = body; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = belly; ctx.fillRect(Math.round(p.x - p.r * 0.5), Math.round(p.y + p.r * 0.35), Math.max(1, Math.round(p.r)), 1);
        if (i % 3 === 0 && p.r > 2) { ctx.fillStyle = dark; ctx.fillRect(Math.round(p.x), Math.round(p.y - p.r * 0.4), 1, 1); }
        // dorsal fin spikes
        if (i % 4 === 2 && p.r > 2.5) { ctx.fillStyle = gold; ctx.fillRect(Math.round(p.x), Math.round(p.y - p.r - 2), 1, 2); }
      });
      // tail flame tuft
      const tail = pts[0];
      ctx.fillStyle = gold;
      for (let k = 0; k < 4; k++) ctx.fillRect(Math.round(tail.x - 2 - k), Math.round(tail.y - 1 + Math.sin(t * 6 + k) * 1.5), 1, 2);

      // head
      const h = pts[N];
      const hx = Math.round(h.x + 3), hy = Math.round(h.y - 1);
      ctx.fillStyle = dark; ctx.fillRect(hx - 6, hy - 5, 13, 10);
      ctx.fillStyle = body; ctx.fillRect(hx - 5, hy - 4, 11, 8);
      ctx.fillStyle = belly; ctx.fillRect(hx + 3, hy, 5, 3); // snout
      ctx.fillStyle = dark; ctx.fillRect(hx + 7, hy, 1, 1);
      const blink = Math.sin(t * 0.8) > 0.97;
      ctx.fillStyle = blink ? dark : '#fffbe0'; ctx.fillRect(hx, hy - 2, 2, blink ? 1 : 2);
      // antlers
      ctx.fillStyle = gold;
      [[-3, 0], [0, 1]].forEach(([dx, o]) => {
        ctx.fillRect(hx + dx, hy - 9 - o, 1, 5 + o);
        ctx.fillRect(hx + dx - 2, hy - 8 - o, 2, 1);
        ctx.fillRect(hx + dx + 1, hy - 10 - o, 2, 1);
      });
      // flowing whiskers
      ctx.fillStyle = glow;
      for (let k = 0; k < 9; k++) {
        const wy = Math.round(hy + 2 + Math.sin(t * 3 + k * 0.6) * 1.5 + k * 0.4);
        ctx.fillRect(hx + 8 + k, wy, 1, 1);
        ctx.fillRect(hx + 6 + k, Math.round(hy + 4 + Math.sin(t * 3 + k * 0.6 + 1) * 1.5 + k * 0.6), 1, 1);
      }
      // pearl
      ctx.fillStyle = Math.sin(t * 4) > 0 ? '#ffffff' : gold;
      ctx.fillRect(hx + 13, hy - 8 + Math.round(Math.sin(t * 2) * 2), 2, 2);

      if (!reduce) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [sprite]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none"
      style={{ width: size, height: size, imageRendering: 'pixelated', filter: 'drop-shadow(0 0 10px hsl(var(--primary) / 0.45))' }}
    />
  );
}
