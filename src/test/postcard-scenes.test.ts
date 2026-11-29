import { describe, expect, it } from 'vitest';
import { collectedSceneIds, postcardEdition, POSTCARD_SCENES } from '@/lib/postcard-scenes';

describe('postcard souvenirs', () => {
  it('keeps each saved postcard scene and stamp stable', () => {
    expect(postcardEdition('saved-card-42')).toEqual(postcardEdition('saved-card-42'));
    expect(postcardEdition('saved-card-42').scene.id).toBe('moon-pier');
  });
  it('counts distinct scenes, not duplicate postcards, toward collection completion', () => {
    expect(collectedSceneIds(['same', 'same']).size).toBe(1);
    const ids = Array.from({ length: 300 }, (_, i) => `card-${i}`);
    expect(collectedSceneIds(ids).size).toBe(8);
    expect(POSTCARD_SCENES.filter(s => s.set === 'After Hours')).toHaveLength(4);
    expect(POSTCARD_SCENES.filter(s => s.set === 'Arcade Adventures')).toHaveLength(4);
  });
  it('keeps rare stamps rare and separate from pet rarity or rewards', () => {
    const stamps = Array.from({ length: 10000 }, (_, i) => postcardEdition(`card-${i}`).stamp);
    const golden = stamps.filter(s => s === 'Golden Postmark').length;
    const holo = stamps.filter(s => s === 'Holo').length;
    expect(golden).toBeGreaterThan(200); expect(golden).toBeLessThan(400);
    expect(holo).toBeGreaterThan(1000); expect(holo).toBeLessThan(1400);
  });
});