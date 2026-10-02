import { motion } from 'framer-motion';

interface PixelEggProps {
  /** Rendered size in px (multiple of 32 keeps pixels crisp) */
  size?: number;
  /** Slightly faded variant for the unknown-opponent slot */
  dim?: boolean;
  className?: string;
}

const SHELL = '#efe6cf';
const SHADE = '#d9cba6';
const OUTLINE = '#2b2b38';
const SPOT_A = '#7dd3fc';
const SPOT_B = '#f9a8d4';
const GLOW = '#facc15';

// [y, x, width] rows of the shell silhouette on a 32x32 grid
const ROWS: Array<[number, number, number]> = [
  [6, 14, 4], [7, 13, 6], [8, 12, 8], [9, 11, 10],
  [10, 10, 12], [11, 10, 12],
  [12, 9, 14], [13, 9, 14], [14, 9, 14], [15, 9, 14],
  [16, 9, 14], [17, 9, 14], [18, 9, 14], [19, 9, 14],
  [20, 9, 14], [21, 9, 14],
  [22, 10, 12], [23, 11, 10], [24, 12, 8], [25, 13, 6], [26, 14, 4],
];

/**
 * Crisp pixel-art egg that idles with the same bob as the pet sprites —
 * used when a pet hasn't hatched or the opponent is still unknown.
 */
export default function PixelEgg({ size = 64, dim = false, className }: PixelEggProps) {
  return (
    <motion.svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-label="Egg"
      className={`${dim ? 'opacity-80' : ''} ${className ?? ''}`}
      animate={{ y: [0, -4, 0] }}
      transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
    >
      {/* Outline */}
      <rect x="13" y="5" width="6" height="1" fill={OUTLINE} />
      {ROWS.map(([y, x, w]) => (
        <rect key={`o${y}`} x={x - 1} y={y} width={w + 2} height="1" fill={OUTLINE} />
      ))}
      <rect x="13" y="27" width="6" height="1" fill={OUTLINE} />
      {/* Shell */}
      {ROWS.map(([y, x, w]) => (
        <rect key={`s${y}`} x={x} y={y} width={w} height="1" fill={SHELL} />
      ))}
      {/* Right-side shading */}
      {ROWS.filter(([y]) => y >= 10 && y <= 24).map(([y, x, w]) => (
        <rect key={`d${y}`} x={x + w - 1} y={y} width="1" height="1" fill={SHADE} />
      ))}
      {/* Bottom shading */}
      <rect x="12" y="24" width="7" height="1" fill={SHADE} />
      <rect x="13" y="25" width="5" height="1" fill={SHADE} />
      {/* Jagged crack near the top — something is hatching */}
      <rect x="13" y="10" width="2" height="1" fill={OUTLINE} />
      <rect x="14" y="11" width="2" height="1" fill={OUTLINE} />
      <rect x="15" y="12" width="2" height="1" fill={OUTLINE} />
      <rect x="16" y="11" width="2" height="1" fill={OUTLINE} />
      <rect x="17" y="10" width="2" height="1" fill={OUTLINE} />
      {/* Warm glow seeping through the crack */}
      <rect x="14" y="11" width="1" height="1" fill={GLOW} />
      <rect x="16" y="12" width="1" height="1" fill={GLOW} />
      <rect x="17" y="11" width="1" height="1" fill={GLOW} />
      {/* Speckles */}
      <rect x="12" y="15" width="2" height="2" fill={SPOT_A} />
      <rect x="19" y="17" width="2" height="2" fill={SPOT_B} />
      <rect x="13" y="20" width="1" height="1" fill={SPOT_B} />
      <rect x="18" y="21" width="2" height="1" fill={SPOT_A} />
      <rect x="15" y="16" width="1" height="1" fill={SPOT_A} opacity="0.7" />
      {/* Shine */}
      <rect x="12" y="8" width="1" height="3" fill="#ffffff" opacity="0.75" />
      <rect x="13" y="8" width="1" height="1" fill="#ffffff" opacity="0.4" />
</motion.svg>
  );
}
