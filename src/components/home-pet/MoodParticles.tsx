import { useMemo } from 'react';
import type { MoodKey } from './mood-config';
import { MOOD_VISUALS } from './mood-config';

interface MoodParticlesProps {
  mood: MoodKey;
  size: number; // container size
}

export default function MoodParticles({ mood, size }: MoodParticlesProps) {
  const vis = MOOD_VISUALS[mood];

  const particles = useMemo(() => {
    return Array.from({ length: vis.particleCount }, (_, i) => ({
      id: i,
      left: 15 + Math.random() * 70,
      delay: Math.random() * 3,
      duration: 2.5 + Math.random() * 2,
      startY: 60 + Math.random() * 30,
      drift: -20 + Math.random() * 40,
      fontSize: mood === 'fast' ? 10 : 8 + Math.random() * 4,
    }));
  }, [mood, vis.particleCount]);

  const isChaotic = mood === 'chaotic';

  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden"
      style={{ width: size + 40, height: size + 40 }}
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute"
          style={{
            left: `${p.left}%`,
            bottom: `${p.startY}%`,
            fontSize: p.fontSize,
            color: isChaotic
              ? `hsl(${(p.id * 60) % 360}, 80%, 65%)`
              : vis.particleColor,
            animation: mood === 'fast'
              ? `mood-speed-line ${p.duration}s ${p.delay}s infinite linear`
              : `mood-float-up ${p.duration}s ${p.delay}s infinite ease-out`,
            opacity: 0,
          }}
        >
          {vis.particleChar}
        </span>
      ))}
    </div>
  );
}
