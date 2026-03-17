## Admin Dashboard Plan

Build a unified admin dashboard at `/admin` with a sidebar layout and four modules. The existing `/admin/bugs` page gets folded in as a tab.

### Architecture

A new `AdminDashboard` page at `/admin` with tab-based navigation across four sections. All sections are admin-gated using the existing `has_role` check.

```text
/admin
├── Overview   (metrics cards + charts)
├── Users      (search, view, edit gems/tier)
├── Games      (feature, reorder, hide/unhide)
└── Bugs       (existing AdminBugReports, embedded)
```

### 1. Overview Dashboard

- **Metrics cards**: Total users (count `profiles`), total sessions (count `game_sessions`), total gems in circulation (sum `profiles.gems`), active subscribers (count where `is_subscribed = true`)
- **Top 5 games by plays last day/week/month** — reuse `get_game_stats()` RPC, show as a simple bar list
- **Recent activity** — last 10 game sessions with username, game, score, timestamp
- All data fetched via existing tables, no new DB schema needed

### 2. User Management

- Search users by username (query `profiles` with `ilike`)
- User detail card: username, level, points, gems, streak, subscription tier, created_at
- Actions: adjust gems (increment/decrement via update), toggle subscription tier (free/pro/ultra), view game history
- **DB migration**: Create an RLS policy on `profiles` allowing admins to update any profile
- No new tables needed — uses existing `profiles` and `game_sessions`

### 3. Game Management

- List all games from `GAMES` array with live stats from `get_game_stats()`
- Toggle hide/unhide per game (uses existing `hidden_games` table)
- "Feature" toggle — new `featured_games` table to pin games to homepage top
- Drag-to-reorder for featured games (order column)
- **DB migration**: Create `featured_games` table (`id`, `game_id text unique`, `sort_order int`, `featured_by uuid`, `featured_at timestamptz`) with admin-only RLS

### 4. Bugs (existing)

- Embed current `AdminBugReports` component as a tab, no changes needed
- add each game's bug reports on the game page below the game, where admin can hide/unhide a game. put it around that. if there are multiple bug reports, present them as cards to swipe right or left. 

### Files to create/edit


| File                                   | Action                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| `src/pages/AdminDashboard.tsx`         | New — main admin page with tab layout                                          |
| `src/components/admin/OverviewTab.tsx` | New — metrics + top games + recent activity                                    |
| `src/components/admin/UsersTab.tsx`    | New — user search, detail cards, gem/tier editing                              |
| `src/components/admin/GamesTab.tsx`    | New — game list with hide/feature toggles                                      |
| `src/components/admin/BugsTab.tsx`     | New — wrapper around existing AdminBugReports logic                            |
| `src/App.tsx`                          | Edit — add `/admin` route, keep `/admin/bugs` redirecting to `/admin?tab=bugs` |
| DB migration                           | `featured_games` table + admin RLS policy for updating any profile             |


### Security

- All admin queries gated by `has_role(auth.uid(), 'admin')` check on mount
- Profile updates by admin use existing RLS + new admin update policy
- `featured_games` table: admin-only INSERT/UPDATE/DELETE, public SELECT

### Not included (future phases)

- Push notification composer (needs segment targeting design)
- Gem store item management (CRUD on `gem_store_items`)
- Analytics charts (needs Mixpanel/Plausible integration)
- Challenge moderation