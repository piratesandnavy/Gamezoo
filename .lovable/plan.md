# Tesla Mode: Analytics, UX Fixes, and Steering Wheel Controls

## Part 1 — Tesla Day-1 Retention Analytics

Currently `game_sessions` tracks `user_id`, `game_id`, `played_at`, and `score` but has no device/platform metadata. To answer "how many Tesla players returned after Day 1," we need to:

### Database changes

- Add a `device_type` text column to `game_sessions` (nullable, default null) to tag sessions as `'tesla'`, `'mobile'`,  `'tablet'`, or `'desktop'`
- Create a database view `tesla_retention_stats` that computes:
  - Total unique Tesla users (sessions where `device_type = 'tesla'`)
  - Day-1 retained users (users who played on Tesla on two distinct calendar days)
  - Day-7 retained users
  - Average sessions per Tesla user

```sql
CREATE OR REPLACE VIEW public.tesla_retention_stats AS
WITH tesla_users AS (
  SELECT user_id, DATE(played_at) AS play_date
  FROM public.game_sessions
  WHERE device_type = 'tesla'
),
first_days AS (
  SELECT user_id, MIN(play_date) AS first_day
  FROM tesla_users GROUP BY user_id
)
SELECT
  COUNT(DISTINCT f.user_id) AS total_tesla_users,
  COUNT(DISTINCT CASE WHEN t.play_date = f.first_day + 1 THEN f.user_id END) AS day1_retained,
  COUNT(DISTINCT CASE WHEN t.play_date <= f.first_day + 7 AND t.play_date > f.first_day THEN f.user_id END) AS day7_retained
FROM first_days f
JOIN tesla_users t ON t.user_id = f.user_id;
```

### Frontend changes

- `**src/pages/GamePage.tsx**`: Detect Tesla browser via user agent (`QtWebEngine` + `Linux` or `Tesla`) and pass `device_type: 'tesla'` in the `metadata` field or the new column when saving sessions
- `**src/hooks/use-game-session.ts**`: Accept optional `deviceType` param, include it in the insert
- `**src/components/admin/OverviewTab.tsx**`: Add a "Tesla Retention" card querying `tesla_retention_stats`, showing total Tesla users, D1 retention %, and D7 retention %

---

## Part 2 — Tesla UX Fixes List

After reviewing the current Tesla mode implementation, here are the issues:


| #   | Issue                                    | Description                                                                                                                           | Fix                                                                                                             |
| --- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 1   | &nbsp;                                   | &nbsp;                                                                                                                                | &nbsp;                                                                                                          |
| 2   | &nbsp;                                   | &nbsp;                                                                                                                                | &nbsp;                                                                                                          |
| 3   | &nbsp;                                   | &nbsp;                                                                                                                                | &nbsp;                                                                                                          |
| 4   | &nbsp;                                   | &nbsp;                                                                                                                                | &nbsp;                                                                                                          |
| 5   | **No Tesla detection for UI hints**      | Games show "use arrow keys" hints even in Tesla mode — should show "use scroll wheel" instead                                         | Create a `useTeslaDetect` hook that exposes `isTesla`, update `ControlHint` to show Tesla-specific instructions |
| 6   | **Touch-none not applied in Tesla mode** | The `touch-none` CSS class isn't applied to the fullscreen game container, causing potential gesture conflicts on Tesla's touchscreen | Add `touch-none` class to the fullscreen game wrapper                                                           |
| 7   | **No Escape key to exit**                | Users expect Escape to exit fullscreen/Tesla mode                                                                                     | Add keydown listener for `Escape` → `setIsFullscreen(false)`                                                    |
| 8   | &nbsp;                                   | &nbsp;                                                                                                                                | &nbsp;                                                                                                          |


---

## Part 3 — Tesla Steering Wheel & Gamepad Controls

### Architecture

Create a unified input system as a React hook: `src/hooks/use-tesla-input.ts`

```text
┌──────────────────────────────────────────┐
│           useTeslaInput(actions)          │
│                                          │
│  ┌─────────────┐  ┌──────────────────┐   │
│  │ Wheel Events │  │ Gamepad API Poll │   │
│  │ (steering)   │  │ (BT controller)  │   │
│  └──────┬──────┘  └────────┬─────────┘   │
│         │                  │             │
│         └──────┬───────────┘             │
│                ▼                         │
│     Normalized Action Dispatch           │
│  UP | DOWN | LEFT | RIGHT | CONFIRM      │
└──────────────────────────────────────────┘
```

### Hook API

```typescript
// src/hooks/use-tesla-input.ts
interface TeslaActions {
  onUp?: () => void;
  onDown?: () => void;
  onLeft?: () => void;
  onRight?: () => void;
  onConfirm?: () => void;
}

function useTeslaInput(actions: TeslaActions, enabled?: boolean): { isTesla: boolean }
```

- **Wheel handler**: Accumulates `deltaY` with a threshold of 40, fires `onUp`/`onDown`. Calls `preventDefault` to block page scroll.
- **Gamepad polling**: Uses `requestAnimationFrame` loop when a gamepad is connected. Maps D-pad and left stick to directional actions, A button to confirm.
- **Detection**: Returns `isTesla: true` when the UA contains `Tesla` or `QtWebEngine` + `Linux`.

### Game integrations

Games that benefit most from steering wheel controls, with specific mappings:


| Game                 | Scroll Wheel                                           | Press/Confirm                                        | Notes                                                       |
| -------------------- | ------------------------------------------------------ | ---------------------------------------------------- | ----------------------------------------------------------- |
| **Snake**            | Scroll up = turn left, scroll down = turn right        | Press = boost (if available)                         | Analog scroll speed = turn sharpness — most fun integration |
| **Tetris**           | Scroll = move piece left/right                         | Press = hard drop                                    | Scroll down while held = soft drop                          |
| **Backgammon**       | Scroll = cycle through playable pieces                 | Press = select/confirm                               | Linear selection is ideal for wheel                         |
| **Sudoku**           | Scroll = cycle through cells                           | Press = enter number mode, then scroll to pick digit | Two-mode interaction                                        |
| **Pong**             | Scroll = move paddle up/down                           | N/A                                                  | Direct analog mapping                                       |
| **Space Invaders**   | Scroll = move ship left/right                          | Press = shoot                                        | Classic fit                                                 |
| **Pac-Man**          | Scroll = cycle direction (up/right/down/left)          | Press = confirm direction change                     | Simplified but playable                                     |
| **Checkers / Chess** | Scroll = cycle through valid pieces, then destinations | Press = confirm selection                            | Two-phase selection                                         |
| **Breakout**         | Scroll = move paddle                                   | Press = launch ball                                  | Direct analog mapping                                       |
| **Frogger**          | Scroll = move up/down                                  | Press = move forward                                 | Good fit                                                    |
| **Minesweeper**      | Scroll = move cursor                                   | Press = reveal cell                                  | Cursor-based navigation                                     |
| **Solitaire**        | Scroll = cycle through cards/stacks                    | Press = select/place                                 | Linear navigation                                           |


### Files to create/modify

**New files:**

- `src/hooks/use-tesla-input.ts` — unified hook with wheel + gamepad handlers

**Modified files:**

- `src/pages/GamePage.tsx` — detect Tesla, pass `device_type` to session saves, apply scroll lock in fullscreen
- `src/hooks/use-game-session.ts` — accept `deviceType` param
- `src/components/games/SnakeGame.tsx` — add `useTeslaInput` with scroll-to-steer mapping
- `src/components/games/TetrisGame.tsx` — add `useTeslaInput` with scroll-to-move mapping
- `src/components/games/BackgammonGame.tsx` — add `useTeslaInput` for piece cycling
- `src/components/games/PongGame.tsx` — add `useTeslaInput` for paddle movement
- `src/components/games/SpaceInvadersGame.tsx` — add `useTeslaInput`
- `src/components/games/BreakoutGame.tsx` — add `useTeslaInput`
- `src/components/admin/OverviewTab.tsx` — add Tesla retention card
- Database migration — add `device_type` column and retention view

### Implementation order

1. Create `use-tesla-input.ts` hook
2. Database migration for `device_type` + retention view
3. Wire Tesla detection + device tagging into GamePage and session saving
4. Apply Tesla UX fixes (scroll lock, exit button, escape key, aspect ratio, control hints)
5. Integrate `useTeslaInput` into Snake and Tetris first (most impactful)
6. Integrate into remaining games (Backgammon, Pong, Space Invaders, Breakout, etc.)
7. Add Tesla retention analytics card to admin dashboard