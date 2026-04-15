

# "Notify Me" + Creator Credit for Community Games

## What it does
1. **Cooking screen**: Adds a "Notify me when ready" checkbox/toggle on the "WE ARE COOKING..." overlay. When checked, the user's profile page will show a notification when the game gets approved.
2. **Creator credit**: Injects a "Created by {username}" credit line into the community game start screen, visible before gameplay begins.

## Technical details

### 1. Notification flag — Database
Add a `notify_on_approve` boolean column (default `false`) to the `community_games` table via migration. When the admin approves a game, a check can be done to send a notification (future enhancement) or the profile page can query for newly-approved games the user created.

### 2. "Notify me" toggle on cooking screen
**File: `src/components/SuggestGameForm.tsx`**
- Add state: `notifyMe` (boolean, default `true`)
- After the game is built (success response from generate-game), update the community game row to set `notify_on_approve = true` if checked — via a simple `supabase.from("community_games").update(...)`.
- UI: Add a small checkbox row below the progress bar on the building overlay (lines 389-418) with text like "🔔 Notify me on my Profile when it's ready"
- Also show the same toggle on the post-build success card (lines 421-455).

### 3. Profile notification for approved games
**File: `src/pages/Profile.tsx`**
- Query `community_games` where `creator_id = user.id AND status = 'approved' AND notify_on_approve = true`.
- Show a dismissible banner/toast: "🎮 Your game '{title}' is now live!" with a link to play it.
- After displaying, update `notify_on_approve = false` so it only shows once.

### 4. Creator credit baked into game
**File: `src/components/games/CommunityGameRenderer.tsx`**
- Before loading the game HTML, show a 3-second splash/credit screen: "🎮 {game title}" + "Created by {creatorUsername}" + "Tap to play"
- Props: add `creatorUsername` and `title` to `CommunityGameRendererProps`

**File: `src/pages/GamePage.tsx`**
- When fetching community game data, also fetch the creator's profile (username, avatar) by joining or doing a second query on `profiles` using `creator_id`.
- Pass `creatorUsername` to `CommunityGameRenderer`.

### 5. RLS update
- Add an UPDATE policy on `community_games` for authenticated users: `auth.uid() = creator_id` limited to the `notify_on_approve` column. Since RLS can't restrict columns, the existing "Creators can view own games" SELECT policy is fine, and we'll add a restricted UPDATE policy: `Using: auth.uid() = creator_id`.

## Files to create/edit
- **Migration**: Add `notify_on_approve` column + creator UPDATE RLS policy
- `src/components/SuggestGameForm.tsx` — Notify toggle on cooking + success screens
- `src/components/games/CommunityGameRenderer.tsx` — Credit splash screen
- `src/pages/GamePage.tsx` — Fetch creator profile, pass to renderer
- `src/pages/Profile.tsx` — Approved game notification banner

