import { motion } from 'framer-motion';

interface PixelEggProps {
  /** Rendered size in px (multiple of 32 keeps pixels crisp) */
  size?: number;
  /** Slightly faded variant for the unknown-opponent slot */
  dim?: boolean;
  className?: string;
}

const SHELL = '#f4eddc';
const SHELL_LIGHT = '#fffaf0';
const SHADE = '#c9b98f';
const DEEP_SHADE = '#8f816c';
const OUTLINE = '#272938';
const SPOT_A = '#22d3ee';
const SPOT_B = '#f472b6';
const GLOW = '#facc15';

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
      animate={{ y: [1, -1, 1], rotate: [-1, 1, -1] }}
      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
    >
      <defs>
        <filter id="egg-inner-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>
      {/* Warm light gathering beneath the shell. */}
      <ellipse cx="16" cy="27" rx="8" ry="2" fill={GLOW} opacity="0.18" filter="url(#egg-inner-glow)" />

      {/* Chunky, readable silhouette with a flatter grounded base. */}
      <path d="M14 4h4v1h3v2h2v3h2v4h2v9h-2v3h-3v2H10v-2H7v-3H5v-9h2v-4h2V7h2V5h3z" fill={OUTLINE} />
      <path d="M14 6h4v1h3v3h2v4h2v8h-2v3h-3v1h-8v-1H9v-3H7v-8h2v-4h2V7h3z" fill={SHELL} />

      {/* Sculpted shell planes. */}
      <path d="M11 8h4v2h-2v3h-2v7H9v-7h1z" fill={SHELL_LIGHT} />
      <path d="M21 10h2v4h2v8h-2v3h-3v1h-4v-2h3v-3h2z" fill={SHADE} />
      <path d="M10 24h12v2h-2v1h-8v-1h-2z" fill={DEEP_SHADE} opacity="0.7" />

      {/* Bold arcade markings wrap around the shell instead of floating as dots. */}
      <path d="M8 14h5v2h2v3h-3v-2H8z" fill={SPOT_A} />
      <path d="M20 11h4v4h-2v2h-3v-3h1z" fill={SPOT_B} />
      <path d="M17 21h3v3h-4v-2h1z" fill={SPOT_A} />
      <path d="M10 21h3v2h-2v2H9v-3h1z" fill={SPOT_B} />

      {/* Lightning-shaped hatch crack with a pulsing core. */}
      <path d="M12 9h4v2h3v2h-2v2h3v2h-4v-2h-3v-2h2v-2h-3z" fill={OUTLINE} />
      <motion.path
        d="M14 10h2v2h2v1h-2v2h2v1h-2v-1h-2v-2h2v-2h-2z"
        fill={GLOW}
        animate={{ opacity: [0.45, 1, 0.45] }}
        transition={{ duration: 1.25, repeat: Infinity, ease: 'easeInOut' }}
      />
      <rect x="11" y="8" width="2" height="4" fill={SHELL_LIGHT} opacity="0.9" />
</motion.svg>
  );
}
