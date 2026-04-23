# The Onboarding Ladder — A Hand-Holding Motivation System

A **9-rung ladder** that walks any visitor from "just landed" → "evangelist." Every existing system (points, gems, collectibles, streaks, levels, pets, referrals, challenges, build, suggest, bug report) gets a **slot** with a clear unlock moment, a clear reward, and a clear nudge to the next rung. Nothing is hidden — but nothing is dumped on them either.

---

## Part 1 — The 9 rungs

```text
Rung 0  GUEST CURIOSITY     →  play 1 game (no signup)
Rung 1  THE HOOK            →  +50 starter gems, welcome pet, pop receipt
Rung 2  FIRST WIN           →  unlock 1st achievement, +collectible roll
Rung 3  STREAK SEED         →  day-2 login = streak shield + bonus
Rung 4  PET BOND            →  name pet, first feed/play action
Rung 5  SOCIAL SPARK        →  daily challenge OR send 1 challenge
Rung 6  CREATOR SPARK       →  suggest idea OR build a game (Pro teaser)
Rung 7  EVANGELIST          →  invite 1 friend, claim referral milestone
Rung 8  CIVIC               →  report a bug OR rate 5 games
```

Each rung has 3 ingredients:

- **Trigger** (something the user just did)
- **Reward** (gems / xp / collectible / pet stat / cosmetic)
- **Whisper** (the next rung teased — never demanded)

```text
┌─────────────────────────────────────────────┐
│  YOU JUST DID:  played Snake                │
│  YOU EARNED:    +12 gems · +120 XP · 👣     │
│  TRY NEXT:      "Beat 200 in Snake to       │
│                  unlock the 💯 Century badge"│
│                 [ Play Again ]   [ Skip ]   │
└─────────────────────────────────────────────┘
```

This card is the **single recurring UI primitive** — call it `MotivationReceipt`. Shown after every game over (in addition to existing ResultCard), every pet care action, every referral event, every claim. It's what makes the ladder feel like a coach, not a checklist.

---

## Part 2 — Quest Log (the spine)

A new lightweight `OnboardingQuest` widget on the Profile page (and a slim banner on `/` for guests) showing **the next 3 rungs only**, never all 9. As one completes, the next slides in. Visual model:

```text
┌────────────────────────────────────────────┐
│  YOUR PATH  (3 of 9)         [collapse ▾]  │
│  ✅ Played first game            +50 💎    │
│  ⬜ Beat 100 in any game          +30 💎    │
│  ⬜ Come back tomorrow           +🔥 streak │
└────────────────────────────────────────────┘
```

- **Storage**: `localStorage` for guests (rungs 0–1), `home_pets` + existing `profiles.streak` + existing `referrals` + existing `game_achievements` for authed users. **No new tables required for v1.** A derived selector reads existing rows and computes "current rung."
- **Skippable**: any quest can be dismissed; it just collapses, never re-prompts that day.

---

## Part 3 — Currency balancing

The key fix: today scores → gems (`gems = max(1, score/100)`) is uniform across all games. A 30-second Snake run and a 5-minute Chess match both pay out roughly proportionally to score, which is wildly unfair.

### New per-game payout tuning

Add an optional field to `Game` in `games-data.ts`:

```ts
interface Game {
  // ...existing
  scoreToGems?: number;  // gems = floor(score / scoreToGems). default 100.
  baseXP?: number;       // flat XP per session regardless of score. default 10.
  rescueThreshold?: number; // already exists — keep
}
```

Then update the DB trigger `update_profile_on_session` to read a small lookup OR (simpler) keep the trigger generic and apply per-game multipliers **client-side** in `useGameSession.saveSession` by passing a normalized `score = rawScore * (100 / scoreToGems)` so the existing trigger formula still holds. This avoids DB migrations for game tuning.

### Suggested tier of payouts


| Game type                                    | scoreToGems | baseXP | Rationale                           |
| -------------------------------------------- | ----------- | ------ | ----------------------------------- |
| Quick arcade (Snake, Tetris, Pong)           | 150         | 8      | High score variance, short sessions |
| Mid puzzles (Sudoku, Minesweeper, Crossword) | 80          | 15     | Mental effort, longer               |
| Long strategy (Chess, Backgammon, Solitaire) | 60          | 25     | High commitment per session         |
| Tap/score games (Flap Dash, Dot Burst)       | 200         | 5      | Explosive scores                    |
| Quiz / RNG (Quiz Blitz, Life Lottery)        | 120         | 10     | Mid effort                          |
| AI-built / community games                   | 200         | 5      | Quality varies, prevent farming     |


Daily caps (per user, per game): **max 50 gems / day / game** to kill grinding. After cap, sessions still award XP and update achievements but stop printing gems. Surfaced as a small "💎 capped — try a different game!" tag on the receipt.

### Other earn rates (one source of truth — a new `src/lib/economy.ts`)

```ts
export const REWARDS = {
  signup_welcome: 50,        // already exists
  daily_login: 5,            // NEW: just opening the app
  streak_day_3: 25,
  streak_day_7: 100,
  streak_day_30: 500,
  first_win_per_game: 20,    // first time you "win" any specific game
  daily_challenge_play: 10,  // already exists
  daily_challenge_top10: 50,
  challenge_sent: 5,
  challenge_won: wager * 2,  // already in resolve_challenge
  rate_a_game: 2,            // small, anti-spam: max 5/day
  suggest_idea: 30,          // one-time, on first accepted suggestion
  bug_report_confirmed: 50,  // admin marks "confirmed" → award
  bug_report_fixed: 100,     // bonus on "fixed"
  build_a_game_submit: 25,   // any submission
  build_a_game_approved: 200,// admin approves
  referral_signup: 50,       // already implied — formalize
  referral_milestone_*: ...  // already in referral_milestone_claims
};
```

This file becomes the **single import** for any UI that quotes a reward, and any backend function that grants one. No more magic numbers scattered across components.

---

## Part 4 — Where each existing system slots in


| System                    | Onboarding role                                                     | When the ladder pings it                                                               |
| ------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Points/XP**             | Long-arc progression. Drives `level`.                               | Every session, scaled by `baseXP + score`.                                             |
| **Gems**                  | Spendable currency for shop / pet shelter / spin re-rolls.          | Every meaningful action above.                                                         |
| **Collectibles**          | Surprise / delight. Pet identity.                                   | Welcome gift, milestones (3, 10, 25, 50 games), referral milestones.                   |
| **Streaks**               | Daily-return loop.                                                  | Day 2, 3, 7, 30 cards on profile + pet bonus.                                          |
| **Levels**                | "You vs yesterday" yardstick.                                       | Up-level confetti + free shop slot reroll.                                             |
| **Pet (Home Pet)**        | Emotional anchor. The reason to come back when score chasing fades. | Naming on day 1, bond meter ticks on each game played, sticker unlocks at bond 3/5/10. |
| **Daily Challenge**       | The drop-in micro ritual.                                           | Featured on rung 5, badge on streak day 3.                                             |
| **Send Challenge**        | First-touch social proof.                                           | Suggested when user beats a friend's all-time high (via leaderboard read).             |
| **Build a Game**          | Creator identity + Pro upsell.                                      | Suggested on rung 6 only after user has played 5 different games (so they "get it").   |
| **Suggest Idea**          | Free creator path for non-Pro.                                      | Always-on, but featured on rung 6 for free users.                                      |
| **Bug Report**            | Civic loyalty.                                                      | Rung 8 nudge ONLY after user has played 20+ sessions (proves investment).              |
| **Referral**              | Growth.                                                             | Rung 7 — first invite gets a fat reward to overcome activation energy.                 |
| **Pet Shelter / Welfare** | Loss-aversion retention loop (already shipped).                     | Reactivates lapsed users via pet seizure → must rescue.                                |


---

## Part 5 — The "first 30 minutes" walkthrough

Guests don't need to sign up to feel the hook.

```text
T+0:00   Land on /  → "Pick a game" pulse on top free game card
T+0:30   Play Snake → game over → ResultCard + MotivationReceipt:
         "+12 score (guest mode). Sign up to keep your gems & unlock
          a free pet 🎁"  [ Sign up — 30 sec ]
T+1:00   Sign up → welcome pet reveal (existing) →
         MotivationReceipt: "+50 💎 starter gems · meet your pet!"
         Quest log appears with rungs 2–4 visible.
T+2:00   Play another game → first 💯 achievement → confetti receipt:
         "Bond +1 with your pet · try the Daily Challenge for +10 💎"
T+5:00   They click Daily Challenge → +10 gems →
         "🔥 come back tomorrow for a streak shield"
T+24:00  Push notification (existing infra): "Your pet misses you 🐾
          Streak day 2 = 5💎 — claim it"
```

After the first session, the ladder is pull, not push: the quest log sits on Profile and the MotivationReceipt fires when relevant.

---

## Part 6 — Anti-grind / fairness

- Daily gem cap per game (above).
- Daily total gem cap from gameplay: **150 gems / day** — beyond that, only XP. Encourages variety + protects economy. tell capped users to go outside and play! 
- Achievement unlocks are NOT capped (one-time anyway).
- Bug reports / suggestions: rate-limit 1 per 6 hours per user (already implicitly enforced; formalize in `BugReportForm` and `SuggestGameForm`).
- Referral rewards stay claim-gated (existing).

---

## Part 7 — What gets built (small, high-leverage scope)

### New

1. `**src/lib/economy.ts**` — single source of truth for all reward amounts + daily caps.
2. `**src/lib/onboarding-quests.ts**` — pure function `computeNextRungs(profile, pet, sessions, referrals): Rung[]` returning the next 1–3 quests.
3. `**src/components/onboarding/MotivationReceipt.tsx**` — the recurring "you did X, earned Y, try Z" card. Used by ResultCard, PetStickerWidget, ReferralPanel, etc.
4. `**src/components/onboarding/QuestLog.tsx**` — collapsible card on Profile; slim banner version on `/` for guests.
5. `**src/components/onboarding/RewardChip.tsx**` — small `+12 💎 +120 XP` pill, reused everywhere a reward fires.

### Edits

- `**src/lib/games-data.ts**` — add optional `scoreToGems`, `baseXP` per game; populate the ~10 most-played first.
- `**src/hooks/use-game-session.ts**` — apply per-game `scoreToGems` normalization before insert; enforce daily gem cap by reading today's `game_sessions` sum.
- `**src/pages/Profile.tsx**` — mount `<QuestLog />` above `ActiveChallenges`.
- `**src/pages/Index.tsx**` — show slim guest quest banner ("Play 1 game → claim 50 💎 starter pack") above hero on first visit.
- `**src/components/games/ResultCard.tsx**` — append `<MotivationReceipt />` block.
- `**src/components/BugReportForm.tsx**`, `**SuggestGameForm.tsx**` — show pending reward chip ("+50💎 if confirmed") to set expectation.
- `**src/components/home-pet/PetStickerWidget.tsx**` — every care action fires a `MotivationReceipt` toast with bond delta + next-rung whisper.
- **DB migration**: add `pending_rewards` table OR (simpler v1) use `metadata` JSON in existing `bug_reports` / `community_games` / `game_suggestions` to mark `reward_paid: true` when admin awards. Admin tab gets a "✅ Award gems" button per row that calls a new `award_user_gems(user_id, amount, reason)` SQL function (security definer, admin-only).

### Out of scope (Phase 2)

- A dedicated achievement gallery page (achievements still unlock and toast — just no page yet).
- Push notifications for quest completion (re-uses existing daily reminder infra; no new wiring).
- Per-user A/B of payout rates.
- Localization of receipt copy.

---

## Part 8 — Why this works (the design rationale, in 5 lines)

1. **Receipts > tutorials**: every action narrates itself + previews the next thing. No modal walls.
2. **3-quest window**: never overwhelms; always a "what's next."
3. **One economy file**: payouts tuneable by a single PR, not 60 components.
4. **Pet = retention floor**: if they stop chasing scores, the pet pulls them back (already shipped).
5. **Civic rungs (bug, suggest, build) are LATE**: only surfaced after investment, so they feel like graduation, not chores.