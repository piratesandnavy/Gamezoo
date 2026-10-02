/**
 * Onboarding Ladder — pure selector that derives the next 1-3 quests
 * from existing user state (no new tables required for v1).
 *
 * Uses: profiles, home_pets, game_sessions counts, referrals,
 * game_achievements, challenges. All passed in as plain summaries.
 */

import { REWARDS } from "./economy";

export type RungId =
  | "rung0_play_one"
  | "rung1_signup"
  | "rung1b_avatar"
  | "rung2_first_win"
  | "rung3_streak_seed"
  | "rung4_pet_bond"
  | "rung5_social_spark"
  | "rung6_creator_spark"
  | "rung7_evangelist"
  | "rung8_civic";

export interface Rung {
  id: RungId;
  title: string;
  /** Short reward description, e.g. "+50 💎". */
  reward: string;
  /** Human whisper for the next-up nudge. */
  whisper?: string;
  /** Primary CTA path. */
  href: string;
  /** Whether the user has completed this rung. */
  completed: boolean;
}

export interface QuestState {
  /** Authenticated user? */
  isAuthenticated: boolean;
  /** Lifetime sessions on this account (or device for guests). */
  sessionCount: number;
  /** Set a profile picture & claimed the bounty. */
  hasAvatar?: boolean;
  /** Has at least one is_win=true session. */
  hasFirstWin: boolean;
  /** Streak days from profile. */
  streak: number;
  /** Pet present + named. */
  petNamed: boolean;
  /** Pet had any care interaction. */
  petCaredFor: boolean;
  /** Played daily challenge today OR sent any challenge. */
  socialSpark: boolean;
  /** Submitted any suggestion OR built any community game. */
  creatorSpark: boolean;
  /** Has at least one referred friend or a milestone claim. */
  hasReferral: boolean;
  /** Filed any bug report OR rated 5+ games. */
  civicAct: boolean;
  /** Distinct game ids played (for unlock gating). */
  distinctGamesPlayed: number;
}

/** Build the full 9-rung definition from current state. */
function allRungs(s: QuestState): Rung[] {
  return [
    {
      id: "rung0_play_one",
      title: "Play your first game",
      reward: "Discover the zoo",
      whisper: "Pick anything from the catalog 👇",
      href: "/",
      completed: s.sessionCount >= 1,
    },
    {
      id: "rung1_signup",
      title: "Sign up to keep your gems",
      reward: `+${REWARDS.signup_welcome} 💎 + a free pet 🐣`,
      whisper: "Save progress across devices.",
      href: "/login",
      completed: s.isAuthenticated,
    },
    {
      id: "rung1b_avatar",
      title: "Snap your Arcade ID — add a profile picture",
      reward: "+25 💎 + 50 XP",
      whisper: "10 seconds. Tap your avatar on your Profile.",
      href: "/profile",
      completed: !!s.hasAvatar,
    },
    {
      id: "rung2_first_win",
      title: "Score your first win in any game",
      reward: `+${REWARDS.first_win_per_game} 💎 · 1st achievement`,
      whisper: "Try a game you've already touched.",
      href: "/",
      completed: s.hasFirstWin,
    },
    {
      id: "rung3_streak_seed",
      title: "Turn on a daily reminder",
      reward: "🔥 streak shield + bonus",
      whisper: "We'll ping you when a new daily challenge drops — gem bonuses scale with streak.",
      href: "/profile?focus=notifications",
      completed: s.streak >= 2,
    },
    {
      id: "rung4_pet_bond",
      title: "Name your pet & give it some love",
      reward: "Bond +1 · sticker unlock",
      whisper: "Feed, play, bathe, or rest — any care counts.",
      href: "/profile",
      completed: s.petNamed && s.petCaredFor,
    },
    {
      id: "rung5_social_spark",
      title: "Play the Daily Challenge or send a challenge",
      reward: `+${REWARDS.daily_challenge_play} 💎`,
      whisper: "Daily Challenge resets every 24h.",
      href: "/",
      completed: s.socialSpark,
    },
    {
      id: "rung6_creator_spark",
      title: "Suggest a game idea or build one with AI",
      reward: `+${REWARDS.suggest_idea} 💎 (suggest) / +${REWARDS.build_a_game_approved} 💎 (approved build)`,
      whisper: "Even a one-line idea counts.",
      href: "/",
      completed: s.creatorSpark,
    },
    {
      id: "rung7_evangelist",
      title: "Invite a friend",
      reward: `+${REWARDS.referral_signup} 💎 + collectible chance`,
      whisper: "Share your invite link from the Profile page.",
      href: "/profile",
      completed: s.hasReferral,
    },
    {
      id: "rung8_civic",
      title: "Report a bug or rate 5 games",
      reward: `+${REWARDS.bug_report_confirmed} 💎 (if confirmed)`,
      whisper: "You've earned the right to influence what we ship.",
      href: "/",
      completed: s.civicAct,
    },
  ];
}

/** Gate which rungs are surface-able right now. */
function isVisible(rung: Rung, s: QuestState): boolean {
  if (rung.id === "rung1b_avatar" && !s.isAuthenticated) return false;
  // Civic only after real investment.
  if (rung.id === "rung8_civic" && s.sessionCount < 20) return false;
  // Creator spark feels right after they've sampled the catalog a bit.
  if (rung.id === "rung6_creator_spark" && s.distinctGamesPlayed < 3) return false;
  return true;
}

/**
 * Return up to 3 quests: any visible incomplete rungs, in order.
 * If everything is done, return the last completed rung as a celebration.
 */
export function computeNextRungs(state: QuestState, max = 3): Rung[] {
  const all = allRungs(state).filter((r) => isVisible(r, state));
  const incomplete = all.filter((r) => !r.completed);
  if (incomplete.length === 0) {
    const lastDone = [...all].reverse().find((r) => r.completed);
    return lastDone ? [lastDone] : [];
  }
  return incomplete.slice(0, max);
}

/** Total progress for the header (X of 9). */
export function ladderProgress(state: QuestState): { done: number; total: number } {
  const all = allRungs(state);
  return { done: all.filter((r) => r.completed).length, total: all.length };
}
