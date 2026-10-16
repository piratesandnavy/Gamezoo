import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { getAnimalById } from '@/lib/pixel-animals';
import { readMutationState } from '@/lib/pet-mutation';

export interface ActivePet { id: string; name: string; species: string; rarity: string; mood: string | null; ascended: boolean }

/** True when the pet is ascended and its owner left the stage toggle on Dragon — the dragon plays, the pet rests. */
export function isDragonFormActive(pet: ActivePet | null | undefined): boolean {
  if (!pet?.ascended) return false;
  try { return localStorage.getItem(`gz_pet_form_${pet.id}`) !== 'original'; } catch { return true; }
}

let cache: ActivePet | null | undefined;
let inflight: Promise<ActivePet | null> | null = null;

async function loadActivePet(): Promise<ActivePet | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;
  const { data } = await supabase
    .from('home_pets')
    .select('id, name, species, rarity, dominant_mood, mutation_traits')
    .eq('user_id', session.user.id)
    .eq('is_active', true)
    .is('seized_at', null)
    .maybeSingle();
  if (!data) return null;
  return { id: data.id, name: data.name || data.species, species: data.species, rarity: data.rarity, mood: data.dominant_mood, ascended: readMutationState(data.mutation_traits as any).isDragonAscended };
}

/** The signed-in user's active pet (cached for the session). */
export function useActivePet() {
  const [pet, setPet] = useState<ActivePet | null>(cache ?? null);
  useEffect(() => {
    let alive = true;
    const load = () => {
      inflight ??= loadActivePet().catch(() => null);
      inflight.then((p) => { cache = p; if (alive) setPet(p); });
    };
    if (cache !== undefined) setPet(cache); else load();
    // Stage swaps invalidate the cache so games always get the pet on stage.
    const onChange = () => { cache = undefined; inflight = null; load(); };
    window.addEventListener('gamezoo:pet-active-changed', onChange);
    return () => { alive = false; window.removeEventListener('gamezoo:pet-active-changed', onChange); };
  }, []);
  return pet;
}

/** Pre-rendered canvas frames for a species (base + optional alt frame). */
export function buildPetFrames(species: string | undefined | null): HTMLCanvasElement[] | null {
  if (!species) return null;
  const sprite = getAnimalById(species);
  if (!sprite) return null;
  const sheets = [sprite.pixels, ...(sprite.framesAlt ? [sprite.framesAlt] : [])];
  return sheets.map((rows) => {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    const ctx = c.getContext('2d')!;
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const idx = parseInt(row[x], 16);
        if (!idx) continue;
        const color = sprite.palette[idx];
        if (!color || color === 'transparent') continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    });
    return c;
  });
}

/**
 * Draw the pet centred at (x, y). Animates by alternating frames or, for
 * single-frame sprites, a squash/stretch "walk/flap" bob.
 */
export function drawPet(
  ctx: CanvasRenderingContext2D, frames: HTMLCanvasElement[], tick: number,
  x: number, y: number, size: number, opts: { rotate?: number; flipX?: boolean; speed?: number } = {},
) {
  const speed = opts.speed ?? 8;
  const phase = Math.floor(tick / speed);
  const frame = frames[phase % frames.length];
  const bob = frames.length > 1 ? 0 : Math.sin(tick / speed * Math.PI) * 0.08;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  if (opts.rotate) ctx.rotate(opts.rotate);
  ctx.scale((opts.flipX ? -1 : 1) * (1 + bob), 1 - bob);
  ctx.drawImage(frame, -size / 2, -size / 2, size, size);
  ctx.restore();
}
