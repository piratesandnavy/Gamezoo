/**
 * Mini Celestial Wyrm for game canvases — same look as the stage dragon
 * (serpent body, gold antlers, small magenta wings) at any size.
 */
export function drawMiniDragon(
  ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number,
  opts: { color?: string; facing?: 1 | -1; tilt?: number } = {},
) {
  const body = opts.color ?? '#c08850';
  const f = opts.facing ?? 1;
  const u = size / 32;
  ctx.save();
  ctx.translate(x, y);
  if (opts.tilt) ctx.rotate(opts.tilt);
  ctx.scale(f, 1);
  ctx.imageSmoothingEnabled = false;
  const N = 12;
  const pts: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    pts.push({ x: (-14 + s * 24) * u, y: Math.sin(s * Math.PI * 2 - t * 0.15) * 3 * u - s * 3 * u, r: (1.2 + Math.sin(s * Math.PI * 0.9) * 2.6) * u });
  }
  // small bat-like wings: membrane fan with finger struts, both sides visible
  const w = pts[Math.round(N * 0.6)];
  const drawWing = (phase: number, back: boolean) => {
    const lift = Math.sin(phase) * 2.5 * u;
    const spread = 9 * u + Math.sin(phase) * 1.5 * u;
    const ax = w.x, ay = w.y - w.r;
    ctx.globalAlpha = back ? 0.5 : 1;
    for (let i = 0; i < 4; i++) {
      const fx = ax + u - i * 1.8 * u;
      const reach = spread - i * 1.2 * u;
      const droop = lift * (i / 3);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(fx, ay - reach + droop, Math.max(1, u * 0.9), reach);
      ctx.fillStyle = body;
      ctx.globalAlpha = (back ? 0.5 : 1) * 0.9;
      ctx.fillRect(fx, ay - reach + droop, Math.max(1, u * 0.7), reach * 0.92);
      ctx.globalAlpha = back ? 0.5 : 1;
      ctx.fillStyle = '#e040a0';
      ctx.fillRect(fx, ay - reach + droop, Math.max(1, u * 0.8), Math.max(1, u * 0.8));
    }
    ctx.globalAlpha = 1;
  };
  drawWing(t * 0.25 - 0.9, true);
  drawWing(t * 0.25, false);
  // body
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  pts.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, p.r + u * 0.7, 0, Math.PI * 2); ctx.fill(); });
  ctx.fillStyle = body;
  pts.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); });
  ctx.fillStyle = '#ffd54a';
  pts.forEach((p, i) => { if (i % 3 === 1) ctx.fillRect(p.x, p.y - p.r - u, u, u * 1.5); });
  // head
  const h = pts[N];
  ctx.fillStyle = body; ctx.fillRect(h.x - 3 * u, h.y - 3 * u, 7 * u, 6 * u);
  ctx.fillStyle = '#fff3d0'; ctx.fillRect(h.x + 2 * u, h.y, 3 * u, 2 * u);
  ctx.fillStyle = '#fffbe0'; ctx.fillRect(h.x, h.y - 2 * u, 1.5 * u, 1.5 * u);
  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(h.x - 2 * u, h.y - 6 * u, u, 3 * u); ctx.fillRect(h.x, h.y - 7 * u, u, 4 * u);
  ctx.restore();
}
