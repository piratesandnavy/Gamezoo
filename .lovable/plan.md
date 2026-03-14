## Async 1v1 Challenge System

### Concept

Player A picks a game, sets a wager (gems), and sends a challenge link. Player B opens the link, accepts, plays the same game. Both scores are compared and the winner takes the pot. Fully async — no need to be online at the same time.

### Flow

```text
┌─────────────┐    share link     ┌─────────────┐
│  Player A   │ ──────────────▶   │  Player B   │
│ picks game  │                   │ opens link  │
│ sets wager  │                   │ accepts bet │
│ plays game  │                   │ plays game  │
│ score saved │                   │ score saved │
└──────┬──────┘                   └──────┬──────┘
       │          compare scores          │
       └──────────────┬───────────────────┘
                      ▼
              Winner gets pot
              Loser keeps XP
```

### Database: New `challenges` table


| Column           | Type        | Notes                                                      |
| ---------------- | ----------- | ---------------------------------------------------------- |
| id               | uuid        | PK                                                         |
| game_id          | text        | Which game                                                 |
| challenger_id    | uuid        | Player A                                                   |
| opponent_id      | uuid        | Player B (null until accepted)                             |
| wager_gems       | int         | Gems staked per player                                     |
| challenger_score | int         | null until played                                          |
| opponent_score   | int         | null until played                                          |
| status           | text        | `open` → `accepted` → `completed` / `expired` / `declined` |
| winner_id        | uuid        | null until resolved                                        |
| expires_at       | timestamptz | Auto-expire after 24h                                      |
| created_at       | timestamptz | &nbsp;                                                     |


RLS: Users can see challenges they're part of, insert as challenger, update their own score.

### New UI Components

**1. Challenge Button (on GamePage)**

- "Challenge a Friend" button next to existing Share button in share the fun box.
- Opens modal: pick gem wager (10/25/50/100), generates a shareable challenge link
- Deducts gems from challenger immediately (held in escrow via status)

**2. Challenge Accept Page (`/challenge/:challengeId`)**

- Shows: game name, challenger username, wager amount
- "Accept & Play" button — deducts opponent gems, sets status to `accepted`, navigates to game
- If expired or already accepted, shows appropriate message

**3. Challenge Banner (on GamePage when playing a challenge)**

- Small banner at top: "Challenge vs @username — 50 gems at stake". in tesla mode, this banner will be on the right.
- On game over, score auto-submits to the challenge record
- If both scores are in, immediately resolves winner and awards gems. 

**4. Active Challenges Widget (on Profile page)**

- List of open/pending challenges with status badges
- "Waiting for opponent" / "Your turn to play" / "You won!" states

### Out-of-the-box additions

- **Double-or-Nothing**: After losing, option to immediately rematch for 2x the wager
- **Challenge streak badge**: Win 3 challenges in a row → special profile flair/badge
- **Spectator replay**: Store the game seed/metadata so the opponent can watch a replay summary of the challenger's run

### Resolution Logic (Edge Function or DB trigger)

When both scores are submitted:

- Compare scores → set `winner_id`
- Transfer `wager_gems * 2` to winner's profile
- If tie → gems returned to both

### Files to create/modify

- **Migration**: Create `challenges` table with RLS
- `**src/pages/ChallengePage.tsx**`: Accept/view challenge
- `**src/components/ChallengeButton.tsx**`: Create challenge modal on GamePage
- `**src/components/ChallengeBanner.tsx**`: In-game challenge context
- `**src/components/ActiveChallenges.tsx**`: Profile widget
- `**src/pages/GamePage.tsx**`: Wire challenge context into game-over handler
- `**src/pages/Profile.tsx**`: Add active challenges section
- `**src/App.tsx**`: Add `/challenge/:challengeId` route
- `**src/hooks/use-game-session.ts**`: Check if current game is a challenge and update challenge record on game over

&nbsp;

and do all these with mimimum and frugal read/write access to the database to minimize hosting costs for the zoo.