export const POSTCARD_SCENES = [
  { id: 'moon-pier', title: 'Midnight at the pier', set: 'After Hours', note: 'The penguin insists the best fish bite after midnight.' },
  { id: 'rooftop', title: 'Above the city', set: 'After Hours', note: 'Found a rooftop with a view. Saved you the best seat.' },
  { id: 'garden', title: 'Firefly garden', set: 'After Hours', note: 'Followed a firefly. Accidentally found a whole secret garden.' },
  { id: 'train', title: 'Last train home', set: 'After Hours', note: 'No rush tonight. Just window seats and passing stars.' },
  { id: 'blocks', title: 'Block party', set: 'Arcade Adventures', note: 'Built a fort out of falling blocks. Surprisingly good insulation.' },
  { id: 'maze', title: 'Snack-route explorer', set: 'Arcade Adventures', note: 'The maze has snacks. The ghosts have opinions.' },
  { id: 'shrine', title: 'Dragon mountain', set: 'Arcade Adventures', note: 'Climbed to the shrine. Even the mountains start small.' },
  { id: 'space', title: 'Zero-gravity picnic', set: 'Arcade Adventures', note: 'Packed lunch for orbit. Crumbs are now their own constellation.' },
] as const;

export type PostcardScene = typeof POSTCARD_SCENES[number];
export type PostcardStamp = 'Common' | 'Holo' | 'Golden Postmark';

function hash(value: string): number {
  let h = 2166136261;
  for (const char of value) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return h >>> 0;
}

// Immutable card identity keeps a souvenir identical across devices and exports.
export function postcardEdition(id: string): { scene: PostcardScene; stamp: PostcardStamp } {
  const roll = hash(`stamp:${id}`) % 100;
  return {
    scene: POSTCARD_SCENES[hash(`scene:${id}`) % POSTCARD_SCENES.length],
    stamp: roll < 3 ? 'Golden Postmark' : roll < 15 ? 'Holo' : 'Common',
  };
}

export function collectedSceneIds(ids: string[]): Set<string> {
  return new Set(ids.map(id => postcardEdition(id).scene.id));
}