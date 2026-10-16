import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/** Equipped value of a metadata key for a global (non game-scoped) cosmetic slot. */
export function useEquippedCosmetic(slot: string, metaKey: string): string | null {
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const { data } = await supabase.from('user_active_cosmetics')
        .select('gem_store_items(metadata)').eq('user_id', session.user.id).eq('slot', slot).is('game_id', null).maybeSingle();
      const v = (data as any)?.gem_store_items?.metadata?.[metaKey];
      if (alive) setKey(typeof v === 'string' ? v : null);
    })();
    return () => { alive = false; };
  }, [slot, metaKey]);
  return key;
}

/** Draws a fading trail behind the Flap Dash flyer from recent y positions (newest last). */
export function drawFlapTrail(ctx: CanvasRenderingContext2D, trail: string | null, x: number, ys: number[], timer: number) {
  if (!trail || ys.length < 2) return;
  const n = ys.length;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const age = n - 1 - i;
    const px = x - 10 - age * 4;
    const py = ys[i];
    const a = (i + 1) / n;
    ctx.globalAlpha = a * 0.8;
    if (trail === 'rainbow') {
      const cols = ['#ef4444', '#f59e0b', '#facc15', '#22c55e', '#3b82f6', '#a855f7'];
      cols.forEach((c, k) => { ctx.fillStyle = c; ctx.fillRect(px, py - 9 + k * 3, 4, 3); });
    } else if (trail === 'candy') {
      ctx.fillStyle = (Math.floor((age + timer / 4) / 2) % 2) ? '#ffffff' : '#ef4444';
      ctx.fillRect(px, py - 4, 4, 8);
    } else if (trail === 'snow') {
      ctx.fillStyle = '#e0f2fe';
      const j = Math.sin((i + timer) * 1.7) * 6;
      ctx.fillRect(px, py + j, 3, 3);
    }
  }
  ctx.restore();
}
