import { useEffect, useRef } from 'react';
import { getAnimalById } from '@/lib/pixel-animals';
import type { PostcardScene as Scene } from '@/lib/postcard-scenes';

interface Props { scene: Scene; species: string; name: string; className?: string }

/** Authored low-resolution dioramas, with the owner's actual collectible sprite. */
export default function PostcardScene({ scene, species, name, className = '' }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.width = 240; canvas.height = 144;
    ctx.imageSmoothingEnabled = false;
    const css = getComputedStyle(document.documentElement);
    const ink = (token: string) => `hsl(${css.getPropertyValue(`--postcard-${token}`).trim()})`;
    const rect = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = ink(color); ctx.fillRect(x, y, w, h);
    };
    const line = (x: number, y: number, xx: number, yy: number, color: string) => {
      ctx.strokeStyle = ink(color); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(xx, yy); ctx.stroke();
    };
    const stars = () => {
      for (let i = 0; i < 28; i++) rect((i * 47 + 13) % 240, (i * 17 + 7) % 79, i % 5 === 0 ? 2 : 1, 1, 'light');
    };
    const moon = () => { rect(181, 13, 18, 18, 'moon'); rect(178, 17, 24, 10, 'moon'); rect(178, 13, 11, 12, 'sky'); };
    const mountains = () => {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 10; j++) rect(i * 56 - j * 3, 55 + j * 5, j * 6 + 8, 6, 'mountain');
    };
    const skyline = () => {
      for (let i = 0; i < 13; i++) {
        const h = 15 + (i * 19 % 49); rect(i * 20, 105 - h, 16, h, 'mountain');
        for (let j = 0; j < h - 5; j += 9) { rect(i * 20 + 3, 109 - h + j, 2, 3, 'gold'); rect(i * 20 + 10, 109 - h + j, 2, 3, 'water'); }
      }
    };
    const tree = (x: number, y: number) => {
      rect(x + 7, y + 18, 4, 27, 'wood'); rect(x, y + 6, 21, 20, 'leaf'); rect(x + 4, y, 14, 30, 'leaf'); rect(x + 3, y + 8, 4, 5, 'mint');
    };
    let px = 95, py = 82;
    rect(0, 0, 240, 144, 'sky'); stars();
    switch (scene.id) {
      case 'moon-pier':
        moon(); mountains(); rect(0, 88, 240, 56, 'sea');
        for (let i = 0; i < 26; i++) rect((i * 29) % 240, 94 + (i * 7) % 46, 7 + i % 9, 1, 'water');
        rect(12, 112, 169, 7, 'wood'); rect(24, 119, 5, 25, 'wood'); rect(157, 119, 5, 25, 'wood');
        for (let x = 15; x < 179; x += 12) rect(x, 112, 1, 7, 'gold');
        px = 89; py = 80; line(119, 94, 156, 73, 'gold'); line(156, 73, 170, 127, 'light');
        rect(45, 96, 13, 17, 'ink'); rect(48, 101, 8, 10, 'light'); rect(49, 94, 8, 6, 'ink'); rect(53, 98, 6, 2, 'gold');
        break;
      case 'rooftop':
        moon(); skyline(); rect(0, 116, 240, 28, 'ink'); rect(0, 112, 240, 4, 'rose');
        rect(22, 95, 40, 4, 'wood'); rect(26, 99, 4, 17, 'wood'); rect(55, 99, 4, 17, 'wood');
        rect(180, 90, 23, 23, 'wood'); tree(181, 59); px = 108; py = 80;
        line(0, 34, 240, 48, 'wood'); for (let i = 0; i < 9; i++) rect(i * 28 + 5, 35 + i * 2, 3, 5, 'gold');
        break;
      case 'garden':
        moon(); mountains(); rect(0, 105, 240, 39, 'leaf'); tree(13, 56); tree(198, 49); tree(44, 69);
        for (let i = 0; i < 23; i++) { rect((i * 37) % 240, 106 + (i * 11) % 30, 2, 6, 'mint'); rect((i * 37) % 240 - 1, 106 + (i * 11) % 30, 4, 2, i % 2 ? 'rose' : 'gold'); }
        for (let i = 0; i < 9; i++) rect(67 + (i * 17) % 105, 39 + (i * 13) % 59, 2, 2, 'gold');
        rect(96, 112, 55, 5, 'mountain'); px = 106; py = 80; break;
      case 'train':
        moon(); skyline(); rect(0, 0, 240, 11, 'wood'); rect(0, 103, 240, 41, 'wood');
        [0, 77, 158, 231].forEach(x => rect(x, 10, 9, 98, 'wood'));
        rect(14, 105, 210, 7, 'gold'); rect(13, 119, 212, 19, 'rose'); rect(24, 113, 46, 10, 'rose'); rect(167, 113, 46, 10, 'rose');
        px = 102; py = 89; rect(145, 111, 12, 9, 'light'); rect(157, 113, 3, 5, 'gold'); break;
      case 'blocks':
        rect(0, 0, 240, 144, 'ink');
        for (let x = 0; x < 240; x += 12) line(x, 0, x, 144, 'mountain');
        for (let y = 0; y < 144; y += 12) line(0, y, 240, y, 'mountain');
        [[12,108,4,'water'],[36,96,3,'rose'],[60,120,5,'gold'],[144,108,5,'mint'],[180,84,3,'rose'],[192,120,4,'water'],[72,24,3,'gold']].forEach(([x,y,n,c]) => {
          for(let i = 0; i < Number(n); i++) { rect(Number(x) + i % 2 * 12, Number(y) + Math.floor(i / 2) * 12, 11, 11, String(c)); rect(Number(x) + i % 2 * 12 + 2, Number(y) + Math.floor(i / 2) * 12 + 2, 7, 1, 'light'); }
        }); px = 104; py = 100; break;
      case 'maze':
        rect(0, 0, 240, 144, 'ink');
        [[8,8,224,6],[8,130,224,6],[8,8,6,128],[226,8,6,128],[30,32,63,6],[30,32,6,35],[115,32,95,6],[65,62,145,6],[30,90,65,6],[150,91,60,6],[64,95,6,22],[177,100,6,17]].forEach(([x,y,w,h]) => { rect(x,y,w,h,'water'); rect(x+1,y+1,w-2,1,'mint'); });
        for (let x = 25; x < 224; x += 15) rect(x, 21, 2, 2, 'gold');
        for (let x = 26; x < 224; x += 15) rect(x, 118, 2, 2, 'gold');
        rect(177,43,14,15,'rose'); rect(180,40,8,3,'rose'); rect(179,45,4,4,'light'); rect(186,45,4,4,'light'); rect(180,46,2,2,'ink'); rect(187,46,2,2,'ink'); px = 102; py = 86; break;
      case 'shrine':
        moon(); mountains(); rect(0, 119, 240, 25, 'mountain');
        for (let i = 0; i < 5; i++) rect(65 + i * 7, 137 - i * 5, 114 - i * 14, 5, 'light');
        rect(63,44,6,74,'rose'); rect(173,44,6,74,'rose'); rect(48,40,146,6,'rose'); rect(56,35,130,5,'rose'); rect(61,56,120,4,'gold');
        tree(10,83); tree(206,82); px = 104; py = 87; break;
      case 'space':
        rect(174,32,33,30,'rose'); rect(169,39,43,16,'rose'); line(156,63,221,19,'gold'); line(156,64,222,20,'gold');
        rect(22,28,18,15,'water'); rect(19,33,24,5,'water');
        rect(60,121,121,11,'mountain'); rect(74,115,97,7,'light');
        rect(88,111,66,7,'rose'); rect(148,104,11,7,'gold'); px = 103; py = 79; break;
    }
    const sprite = getAnimalById(species) ?? getAnimalById('hamster');
    if (sprite) sprite.pixels.forEach((row, y) => [...row].forEach((pixel, x) => {
      const index = parseInt(pixel, 16);
      if (!index || !sprite.palette[index]) return;
      ctx.fillStyle = sprite.palette[index]; ctx.fillRect(px + x, py + y, 1, 1);
    }));
  }, [scene, species]);
  return <canvas ref={ref} role="img" aria-label={`${name} at ${scene.title}`} className={`postcard-scene block aspect-[5/3] w-full ${className}`} />;
}