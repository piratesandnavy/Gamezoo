import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export const PET_SLOTS = ['pet_head', 'pet_face'] as const;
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

export type PetLook = Partial<Record<'pet_head' | 'pet_face', string>>;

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
        const key = r.gem_store_items?.metadata?.overlay;
        if (key && PET_OVERLAYS[key]) next[r.slot as 'pet_head' | 'pet_face'] = key;
      });
      setLook(next);
    };
    load();
    window.addEventListener(PET_COSMETICS_EVENT, load);
    return () => { alive = false; window.removeEventListener(PET_COSMETICS_EVENT, load); };
  }, []);
  return look;
}
