/**
 * Single source of truth for all reward amounts and daily caps.
 * Import from here in any UI that quotes a reward, and any backend
 * function that grants one — no more magic numbers across components.
 */

export const REWARDS = {
  /** Granted to new accounts via the welcome flow (existing default). */
  signup_welcome: 50,
  /** Just opening the app (server-driven later; placeholder for UI display). */
  daily_login: 5,
  /** Streak day bonuses. */
  streak_day_3: 25,
  streak_day_7: 100,
  streak_day_30: 500,
  /** First time a user "wins" any specific game (per-game). */
  first_win_per_game: 20,
  /** Playing the daily challenge once. */
  daily_challenge_play: 10,
  /** Top-10 finish on today's daily challenge. */
  daily_challenge_top10: 50,
  /** Sending a challenge to a friend. */
  challenge_sent: 5,
  /** Note: challenge winnings = wager * 2 (paid by resolve_challenge SQL). */
  /** Rating any game (anti-spam: max 5/day). */
  rate_a_game: 2,
  /** First accepted suggestion (one-time). */
  suggest_idea: 30,
  /** Admin marks bug as confirmed. */
  bug_report_confirmed: 50,
  /** Admin marks bug as fixed (bonus on top of confirmed). */
  bug_report_fixed: 100,
  /** Any AI-built game submission. */
  build_a_game_submit: 25,
  /** Admin approves an AI-built game. */
  build_a_game_approved: 200,
  /** A friend signs up via your link. */
  referral_signup: 50,
} as const;

export type RewardKey = keyof typeof REWARDS;

/** XP awarded as a flat baseline per game session, on top of score. */
export const DEFAULT_BASE_XP = 10;

/** Default score-to-gems divisor for any game without per-game tuning. */
export const DEFAULT_SCORE_TO_GEMS = 100;

/** Anti-grind caps. After these, XP still flows; gems do not. */
export const DAILY_GEM_CAP_PER_GAME = 50;
export const DAILY_GEM_CAP_TOTAL = 150;

/** Friendly copy for the receipt when a cap is hit. */
export const CAP_HIT_MESSAGES = {
  per_game: "💎 capped on this game — try a different one!",
  total: "💎 daily gem cap hit — go outside and play! ☀️",
} as const;

/** Compute net gems from a raw score given per-game tuning. */
export function gemsFromScore(score: number, scoreToGems?: number): number {
  if (score <= 0) return 0;
  const divisor = scoreToGems ?? DEFAULT_SCORE_TO_GEMS;
  return Math.max(0, Math.floor(score / divisor));
}

/** Compute total XP for a session: baseXP + raw score. */
export function xpFromSession(score: number, baseXP?: number): number {
  return Math.max(0, (baseXP ?? DEFAULT_BASE_XP) + Math.max(0, score));
}
