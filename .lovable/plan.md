

## Plan: Admin Game Visibility Toggle

### Overview
Add a database table to track hidden games, and an admin-only toggle on each game page to hide/unhide games. Hidden games are filtered out of the homepage for regular users but remain accessible to admins.

### Database Changes

**New table: `hidden_games`**
```sql
CREATE TABLE public.hidden_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id text NOT NULL UNIQUE,
  hidden_by uuid NOT NULL,
  hidden_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.hidden_games ENABLE ROW LEVEL SECURITY;

-- Admins can do everything
CREATE POLICY "Admins can manage hidden games" ON public.hidden_games
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Everyone can read (so the frontend can filter)
CREATE POLICY "Anyone can view hidden games list" ON public.hidden_games
  FOR SELECT TO authenticated
  USING (true);
```

### Code Changes

1. **`src/pages/GamePage.tsx`** — Add admin panel section:
   - Query `user_roles` to check if current user is admin (same pattern as `AdminBugReports.tsx`)
   - Query `hidden_games` for current game's visibility status
   - Render a toggle button (e.g. "Hide Game" / "Unhide Game") with `EyeOff`/`Eye` icon, only visible to admins
   - Insert/delete from `hidden_games` on toggle

2. **`src/pages/Index.tsx`** — Filter hidden games:
   - Query `hidden_games` table to get list of hidden game IDs
   - Check if user is admin
   - Filter `GAMES` array: exclude hidden games for non-admins, show all (with a badge) for admins

### Technical Details

- Admin check reuses the existing `user_roles` table query pattern from `AdminBugReports.tsx`
- The toggle will appear below the game area on the game page, styled as a compact admin controls section with a warning color scheme
- Hidden games on the Index page for admins will show a subtle "HIDDEN" badge overlay on the game card

