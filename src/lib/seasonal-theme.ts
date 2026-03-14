/**
 * Seasonal Theme System
 * Auto-detects the current season/holiday and swaps CSS variables on :root.
 * Falls back to the default neon-arcade theme when no season is active.
 */

interface SeasonalOverride {
  name: string;
  emoji: string;
  /** Partial override of CSS custom properties (HSL values only) */
  vars: Record<string, string>;
}

const SEASONS: { check: (m: number, d: number) => boolean; theme: SeasonalOverride }[] = [
  // Halloween: Oct 15 – Nov 1
  {
    check: (m, d) => (m === 10 && d >= 15) || (m === 11 && d <= 1),
    theme: {
      name: "Halloween",
      emoji: "🎃",
      vars: {
        "--primary": "25 100% 50%",
        "--neon-cyan": "25 100% 50%",
        "--neon-green": "120 80% 35%",
        "--neon-yellow": "45 100% 50%",
        "--accent": "275 80% 50%",
        "--neon-purple": "275 80% 50%",
      },
    },
  },
  // Christmas: Dec 10 – Dec 31
  {
    check: (m, d) => m === 12 && d >= 10,
    theme: {
      name: "Christmas",
      emoji: "🎄",
      vars: {
        "--primary": "140 70% 45%",
        "--neon-cyan": "140 70% 45%",
        "--secondary": "0 80% 55%",
        "--neon-magenta": "0 80% 55%",
        "--neon-yellow": "45 90% 55%",
        "--accent": "0 80% 55%",
      },
    },
  },
  // Valentine's: Feb 10 – Feb 16
  {
    check: (m, d) => m === 2 && d >= 10 && d <= 16,
    theme: {
      name: "Valentine's",
      emoji: "💝",
      vars: {
        "--primary": "340 90% 60%",
        "--neon-cyan": "340 90% 60%",
        "--secondary": "320 100% 65%",
        "--neon-magenta": "320 100% 65%",
        "--neon-yellow": "350 90% 70%",
      },
    },
  },
  // St Patrick's: Mar 14 – Mar 18
  {
    check: (m, d) => m === 3 && d >= 14 && d <= 18,
    theme: {
      name: "St. Patrick's",
      emoji: "☘️",
      vars: {
        "--primary": "140 80% 45%",
        "--neon-cyan": "140 80% 45%",
        "--neon-green": "120 90% 40%",
        "--neon-yellow": "80 90% 50%",
        "--accent": "160 70% 40%",
      },
    },
  },
  // New Year: Jan 1 – Jan 3
  {
    check: (m, d) => m === 1 && d <= 3,
    theme: {
      name: "New Year",
      emoji: "🎆",
      vars: {
        "--neon-yellow": "45 100% 60%",
        "--primary": "45 100% 55%",
        "--neon-cyan": "45 100% 55%",
        "--accent": "280 100% 65%",
      },
    },
  },
];

let _activeSeason: SeasonalOverride | null = null;

/**
 * Detect and apply any active seasonal theme.
 * Call once on app mount.
 */
export function applySeasonalTheme(): SeasonalOverride | null {
  const now = new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();

  const match = SEASONS.find((s) => s.check(month, day));
  if (!match) {
    _activeSeason = null;
    return null;
  }

  const root = document.documentElement;
  for (const [prop, value] of Object.entries(match.theme.vars)) {
    root.style.setProperty(prop, value);
  }

  _activeSeason = match.theme;
  return match.theme;
}

/**
 * Remove seasonal overrides and restore defaults.
 */
export function clearSeasonalTheme() {
  if (!_activeSeason) return;
  const root = document.documentElement;
  for (const prop of Object.keys(_activeSeason.vars)) {
    root.style.removeProperty(prop);
  }
  _activeSeason = null;
}

/**
 * Get the currently active seasonal theme, if any.
 */
export function getActiveSeason(): SeasonalOverride | null {
  return _activeSeason;
}
