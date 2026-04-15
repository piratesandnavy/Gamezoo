

# Add "+18" Adult Content Flag for Games

## What it does
Adds an admin toggle to mark games as "+18" (adult content). The flag appears as a badge in the admin games list, and as a toggle button in the mini admin panel on each game page. On mobile, all admin buttons show icons only (no text labels).

## Technical details

### 1. Database — New `nsfw_games` table
Create a table following the exact same pattern as `hidden_games` and `featured_games`:

```sql
CREATE TABLE public.nsfw_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id text NOT NULL UNIQUE,
  flagged_by uuid NOT NULL,
  flagged_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.nsfw_games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage nsfw games" ON public.nsfw_games
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin')) WITH CHECK (has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can view nsfw games list" ON public.nsfw_games
  FOR SELECT TO authenticated USING (true);
```

### 2. Admin Games List — `src/components/admin/GamesTab.tsx`
- Import `ShieldAlert` icon from lucide-react
- Add query for `nsfw_games` (same pattern as `hidden_games` / `featured_games`)
- Add `toggleNsfw` mutation (insert/delete from `nsfw_games`)
- Add a `ShieldAlert` icon button next to the existing Feature/Hide buttons
- Show a red "+18" badge on flagged games (like the "HIDDEN" badge)
- All three buttons are already icon-only at small sizes via the existing pattern

### 3. Mini Admin Panel — `src/pages/GamePage.tsx`
- Add `nsfw_games` query and `toggleNsfwMutation` (same pattern as hidden/featured)
- Pass `isGameNsfw` and `toggleNsfwMutation` to `AdminGameSection`
- Add a third button with `ShieldAlert` icon, styled in orange/amber for the "+18" state
- Mobile: update existing Feature and Hide buttons to be icon-only on mobile (hide `<span>` text below `sm`), matching the new +18 button pattern — this is already partially done for the Feature button but not for the Hide button

### 4. Mobile icon-only treatment
The existing Feature button already hides text on mobile (`hidden sm:inline`). The Hide button currently always shows text. Both the Hide button text and the new +18 button text will use the same `hidden sm:inline` pattern so all three buttons become icon-only on mobile.

## Files to create/edit
- **Migration**: Create `nsfw_games` table with admin-only RLS
- `src/components/admin/GamesTab.tsx` — Add +18 toggle button and badge
- `src/pages/GamePage.tsx` — Add +18 to `AdminGameSection` and queries

