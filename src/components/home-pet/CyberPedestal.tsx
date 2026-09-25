import { motion } from 'framer-motion';
import { MOOD_VISUALS, type MoodKey } from './mood-config';

interface CyberPedestalProps {
  mood?: string | null;
  width?: number;
  /** 0..1 — how energised the ring pulse feels */
  intensity?: number;
}

/**
 * Isometric neon platform the pet stands on. Pure CSS/3D transforms —
 * scanline rings + ambient mood underglow keyed to mood-config.
 */
export default function CyberPedestal({ mood, width = 180, intensity = 1 }: CyberPedestalProps) {
  const vis = mood && MOOD_VISUALS[mood as MoodKey] ? MOOD_VISUALS[mood as MoodKey] : null;
  const glow = vis?.auraColor ?? 'hsl(var(--primary) / 0.28)';
  const ring = vis?.particleColor ?? 'hsl(var(--primary) / 0.7)';

  return (
    <div
      className="pointer-events-none relative"
      style={{ width, height: width * 0.34, perspective: 500 }}
      aria-hidden
    >
      {/* Ground bloom */}
      <div
        className="absolute inset-x-0 top-1/4 mx-auto rounded-[50%] blur-xl"
        style={{ width: width * 0.9, height: width * 0.28, background: glow }}
      />

      {/* Tilted disc with concentric scanline rings */}
      <div
        className="absolute inset-0"
        style={{ transform: 'rotateX(62deg)', transformStyle: 'preserve-3d' }}
      >
        {[1, 0.72, 0.46].map((s, i) => (
          <motion.div
            key={s}
            className="absolute left-1/2 top-1/2 rounded-full"
            style={{
              width: width * s,
              height: width * s,
              marginLeft: -(width * s) / 2,
              marginTop: -(width * s) / 2,
              border: `1px solid ${ring}`,
              opacity: 0.55 - i * 0.12,
              boxShadow: `0 0 ${12 + i * 6}px ${glow}`,
            }}
            animate={{ scale: [1, 1 + 0.035 * intensity, 1], opacity: [0.2, 0.55, 0.2] }}
            transition={{ duration: 2.6 + i * 0.5, repeat: Infinity, ease: 'easeInOut', delay: i * 0.3 }}
          />
        ))}
        <div
          className="absolute left-1/2 top-1/2 rounded-full"
          style={{
            width: width * 0.62,
            height: width * 0.62,
            marginLeft: -(width * 0.62) / 2,
            marginTop: -(width * 0.62) / 2,
            background: `radial-gradient(circle, ${glow}, transparent 70%)`,
          }}
        />
      </div>
    </div>
  );
}
