import React, { useRef, useEffect } from 'react';
import { PixelAnimalSprite } from '@/lib/pixel-animals';

interface PixelAnimalProps {
  sprite: PixelAnimalSprite;
  scale?: number;
  className?: string;
}

const PixelAnimal: React.FC<PixelAnimalProps> = ({ sprite, scale = 4, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const size = 32;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, size, size);

    for (let y = 0; y < sprite.pixels.length; y++) {
      const row = sprite.pixels[y];
      for (let x = 0; x < row.length; x++) {
        const idx = parseInt(row[x], 16);
        if (idx === 0) continue;
        const color = sprite.palette[idx];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, [sprite]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{
        width: 32 * scale,
        height: 32 * scale,
        imageRendering: 'pixelated',
      }}
    />
  );
};

export default PixelAnimal;
