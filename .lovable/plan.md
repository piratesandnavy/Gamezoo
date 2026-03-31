# Challenge System V2 — Social Viral Loop

## Overview

Transform the challenge system from a login-gated, UUID-link flow into a fully public, anonymous-friendly social challenge experience with OG-ready share links, cosmetic wager labels, public attempt leaderboards, and a zero-friction play-first-signup-later funnel.

## Architecture

```text
SHARE FLOW:
Player finishes game → Challenge modal (+ wager label) → Creates challenge
→ Edge function generates OG image → Share link = edge function HTML endpoint
→ Crawlers get OG tags, real users get JS-redirected to SPA

ACCEPT FLOW:
Stranger clicks link → SPA /challenge/:username/:gameSlug
→ Landing page (no auth wall) → "ACCEPT" → Game starts immediately
→ Score banner visible → Game over → Result + share trigger
→ Signup prompt (only after result)
```

## Database Changes

### 1. Add columns to `challenges` table

```sql
ALTER TABLE challenges
  ADD COLUMN wager_label text DEFAULT NULL,
  ADD COLUMN challenge_slug text DEFAULT NULL;
```

- `wager_label`: free-text cosmetic wager ("loser buys coffee ☕")
- `challenge_slug`: unique slug for vanity URLs, generated as `{username}-{game_id}-{short_id}`

### 2. New table: `challenge_attempts`

Tracks every play attempt on a challenge (anonymous or logged-in):

```sql
CREATE TABLE challenge_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id uuid NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  user_id uuid DEFAULT NULL,
  display_name text DEFAULT 'Anonymous',
  score integer NOT NULL DEFAULT 0,
  played_at timestamptz DEFAULT now()
);
ALTER TABLE challenge_attempts ENABLE ROW LEVEL SECURITY;
-- Anyone can view attempts (public leaderboard)
CREATE POLICY "Anyone can view attempts" ON challenge_attempts FOR SELECT TO public USING (true);
-- Anyone can insert (anonymous play)
CREATE POLICY "Anyone can insert attempts" ON challenge_attempts FOR INSERT TO public WITH CHECK (true);
```

### 3. Remove expiration requirement

Challenges with `challenge_slug` never expire — update queries to treat slugged challenges as permanent.

## Edge Functions

### `challenge-og-image` — Dynamic OG image generator

Generates a 1200x630 PNG scorecard showing:

- Challenger username + avatar
- Game name + emoji
- Score to beat
- Wager label (if set)
- GameZoo branding

Uses Lovable AI image generation (gemini-3.1-flash-image-preview) to produce the image, cached in a storage bucket by challenge slug.

### `challenge-share` — HTML page for crawlers

Serves a minimal HTML page with:

- Proper `og:title`, `og:description`, `og:image` meta tags
- `og:image` pointing to `challenge-og-image` function URL
- JavaScript redirect to `gamezoo.lovable.app/challenge/:username/:gameSlug`
- Fallback `<noscript>` link

This is the actual URL that gets shared. When the ChallengeButton generates a link, it produces: `${SUPABASE_URL}/functions/v1/challenge-share?slug={challenge_slug}` — crawlers see OG tags, humans get redirected to the SPA.

## Frontend Changes

### 1. `ChallengeButton.tsx` — merge trash talk with wager label + new link format

- merge "WAGER LABEL" input field in trash talk suggestions (e.g. "loser buys coffee ☕")
- other Quick-pick chips: "Loser buys coffee ☕", "Winner picks the movie 🎬", "Bragging rights only 👑", "Loser does 20 pushups 💪"
- On challenge creation: generate `challenge_slug`, store `wager_label`
- Share link now uses edge function URL for OG support
- Display link also shows the vanity SPA URL for clean copy
- keep the appearnce of buttons and other elements consistent with what it is now. dont make design/style changes on your own.

### 2. New route: `/challenge/:username/:gameSlug`

Add route to `App.tsx`. The component resolves the challenge by looking up `challenge_slug` matching `{username}-{gameSlug}-*` pattern.

### 3. `ChallengePage.tsx` — Complete redesign

Three modes: **Landing** (pre-play), **Playing** (in-game), and **Result** (post-game).

**Landing mode** (what strangers see):

- Challenger name, avatar, pet emoji
- Game name, emoji, one-line description from `games-data.ts`
- Score to beat (large, prominent)
- Wager label (if set) + gem stake
- Trash talk message
- Large "ACCEPT CHALLENGE" button — NO login required
- "Who's tried this challenge" leaderboard of previous attempts (from `challenge_attempts`)
- Clean, focused layout designed for zero-context visitors

**Playing mode** (after clicking Accept):

- Renders the game component directly (same as `GamePage` but minimal chrome)
- Persistent top banner: "@{username} scored {X} — beat it!" with score-to-beat always visible
- No navbar/footer — fully immersive

**Result mode** (after game over):

- Score comparison: "You scored {Y} vs {username}'s {X}"
- Win: celebratory animation + "You beat {username} by {diff} points 🔥" + "Send them this" share button (generates reverse taunt link)
- Lose: "Try Again" button + "Challenge them back" button
- Below result: save attempt to `challenge_attempts`
- **Only now**: if user is anonymous, show signup prompt — "Create an account to save your score and challenge back" with a login/signup form inline. add a bonus point that they will get a pet as sign up gift. its cute they should try that!!
- Never gate the game behind signup

### 4. `ChallengeBanner.tsx` — Update for anonymous challenge play

Support showing the "beat this score" banner for anonymous challenge plays (not just accepted gem-wagered challenges).

### 5. `GameOverScreen.tsx` — No changes needed

The challenge flow on the new `ChallengePage` handles its own game-over logic separately.

## Files Changed


| File                                             | Action                                                                                               |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `supabase/migrations/`                           | **Migration** — add `wager_label`, `challenge_slug` to challenges; create `challenge_attempts` table |
| `supabase/functions/challenge-og-image/index.ts` | **Create** — generates 1200x630 PNG scorecard                                                        |
| `supabase/functions/challenge-share/index.ts`    | **Create** — serves HTML with OG meta tags + JS redirect                                             |
| `src/components/ChallengeButton.tsx`             | **Edit** — add wager label input, new link format, slug generation                                   |
| `src/pages/ChallengePage.tsx`                    | **Rewrite** — three-mode page (landing/playing/result), anonymous support, public leaderboard        |
| `src/App.tsx`                                    | **Edit** — add `/challenge/:username/:gameSlug` route                                                |
| `src/hooks/use-challenge.ts`                     | **Edit** — update `createChallenge` to accept `wagerLabel`, generate slug, return slug               |


## Design Constraints Honored

- No signup wall before game — signup comes after the dopamine hit
- Challenge links are permanent (no expiry for slugged challenges)
- OG image preview via edge function HTML endpoint
- 2 taps from link click to playing (landing → Accept → game starts)
- Result screen has clear emotional beat + share trigger
- Landing page designed for strangers (full context: who, what game, what score)
- Public "Who's tried this" leaderboard makes links feel alive