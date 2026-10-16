import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const PET_SLOTS = ['pet_head', 'pet_face', 'pet_backdrop', 'pet_aura'] as const;
export type PetSlotKey = (typeof PET_SLOTS)[number];
export const PET_COSMETICS_EVENT = 'gamezoo:pet-cosmetics-changed';

/** Pixel art overlays. Each row is a string; chars map to palette. '.' = transparent. */
export interface PixelOverlay { rows: string[]; palette: Record<string, string>; slot: 'pet_head' | 'pet_face' }

export const PET_OVERLAYS: Record<string, PixelOverlay> = {
  crown: {
    slot: 'pet_head',
    palette: { y: '#facc15', o: '#b45309', r: '#ef4444', c: '#22d3ee' },
    rows: ['y..y..y', 'yy.y.yy', 'yyyyyyy', 'yrycyry', 'ooooooo'],
  },
  party_hat: {
    slot: 'pet_head',
    palette: { m: '#e879f9', c: '#22d3ee', w: '#ffffff' },
    rows: ['...w...', '...m...', '..mcm..', '..cmc..', '.mcmcm.', 'mcmcmcm'],
  },
  beanie: {
    slot: 'pet_head',
    palette: { c: '#22d3ee', d: '#0e7490', w: '#ffffff' },
    rows: ['...w...', '.ccccc.', 'ccccccc', 'ddddddd'],
  },
  santa_hat: {
    slot: 'pet_head',
    palette: { r: '#ef4444', d: '#991b1b', w: '#ffffff', s: '#e2e8f0' },
    rows: ['.....ww', '....rrw', '...rrd.', '..rrrr.', '.rrdrrr', 'wwwwwww', 'swswsws'],
  },
  ribbon: {
    slot: 'pet_head',
    palette: { p: '#f472b6', d: '#be185d', w: '#fce7f3' },
    rows: ['pp...pp', 'pwp.pwp', 'ppddDpp'.replace('D', 'd'), '.pd.dp.', '.d...d.'],
  },
  reindeer_antlers: {
    slot: 'pet_head',
    palette: { b: '#92400e', t: '#b45309' },
    rows: ['b.b...b.b', '.bb...bb.', '..b...b..', '..t...t..'],
  },
  elf_cap: {
    slot: 'pet_head',
    palette: { g: '#16a34a', d: '#14532d', y: '#facc15', r: '#ef4444' },
    rows: ['y......', '.gg....', '..ggg..', '..gdgg.', '.ggggg.', 'rrrrrrr'],
  },
  rudolph_nose: {
    slot: 'pet_face',
    palette: { r: '#ef4444', w: '#fecaca' },
    rows: ['.........', '.........', '...wrr...', '...rrr...'],
  },
  shades: {
    slot: 'pet_face',
    palette: { k: '#0a0a0a', g: '#e879f9' },
    rows: ['kkkkkkkkk', 'kgkk.kkgk', '.kk...kk.'],
  },
  cyber_goggles: {
    slot: 'pet_face',
    palette: { k: '#1f2937', c: '#22d3ee', w: '#a5f3fc' },
    rows: ['kkkkkkkkk', 'kcwkkkcwk', 'kcckkkcck', 'kkk...kkk'],
  },
  bandana: {
    slot: 'pet_face',
    palette: { r: '#ef4444', w: '#ffffff' },
    rows: ['rrrrrrrrr', 'rwrrwrrwr', '.rrrrrrr.', '..rrrrr..', '....r....'],
  },
};

/** Stage backdrops & auras are CSS scenes, not pixel overlays. */
export const PET_BACKDROPS: Record<string, { label: string; background: string; particle?: string }> = {
  fireplace: { label: 'Cozy Fireplace', background: 'radial-gradient(ellipse at 50% 100%, hsl(25 95% 50% / 0.55), hsl(10 70% 22% / 0.6) 45%, hsl(15 40% 8% / 0.4) 80%)', particle: '🧦' },
  arcade_alley: { label: 'Neon Arcade Alley', background: 'linear-gradient(180deg, hsl(285 80% 25% / 0.55), hsl(190 90% 30% / 0.35) 60%, hsl(320 90% 40% / 0.35))' },
  galaxy: { label: 'Celestial Galaxy', background: 'radial-gradient(circle at 30% 30%, hsl(270 80% 45% / 0.55), transparent 50%), radial-gradient(circle at 75% 60%, hsl(190 90% 45% / 0.45), transparent 50%), hsl(240 60% 8% / 0.6)', particle: '✦' },
  snowfall: { label: 'Snowfall', background: 'linear-gradient(180deg, hsl(210 60% 30% / 0.5), hsl(200 40% 75% / 0.25))', particle: '❄' },
};
export const PET_AURAS: Record<string, { label: string; particle: string; color: string }> = {
  snowflake: { label: 'Snowflake Drift', particle: '❄', color: 'hsl(195 90% 80%)' },
  starlight: { label: 'Starlight Orbit', particle: '✦', color: 'hsl(50 100% 70%)' },
  glitch: { label: 'Glitch Hologram', particle: '▚', color: 'hsl(300 90% 65%)' },
  embers: { label: 'Fiery Embers', particle: '•', color: 'hsl(20 100% 60%)' },
};

export type PetLook = Partial<Record<PetSlotKey, string>>;
/** Pixel overlays only (hats/face), for PetCosmeticLayer. */
export const overlayLook = (l: PetLook): PetLook => ({ pet_head: l.pet_head, pet_face: l.pet_face });

/** Equipped pet cosmetics for the current user (overlay keys). */
export function usePetLook(): PetLook {
  const [look, setLook] = useState<PetLook>({});
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { if (alive) setLook({}); return; }
      const { data } = await supabase
        .from('user_active_cosmetics')
        .select('slot, gem_store_items(metadata)')
        .eq('user_id', session.user.id)
        .in('slot', PET_SLOTS as unknown as string[]);
      if (!alive) return;
      const next: PetLook = {};
      (data ?? []).forEach((r: any) => {
        const m = r.gem_store_items?.metadata ?? {};
        const key = m.overlay ?? m.backdrop ?? m.aura;
        if (key && (PET_OVERLAYS[key] || PET_BACKDROPS[key] || PET_AURAS[key])) next[r.slot as PetSlotKey] = key;
      });
      setLook(next);
    };
    load();
    window.addEventListener(PET_COSMETICS_EVENT, load);
    return () => { alive = false; window.removeEventListener(PET_COSMETICS_EVENT, load); };
  }, []);
  return look;
}
