# AI Game Creator for Pro Users

## Overview

Add a "BUILD THIS GAME" button below the existing "SUBMIT IDEA" in the Suggest Game section. Pro/Ultra users can describe a game and an AI generates a playable canvas-based game component. The game goes into a pending state for admin approval, then becomes available to all players.

## Architecture

This is a **massive** feature with significant complexity. Here's how it breaks down:

```text
User describes game
  → Edge Function calls Lovable AI to generate game code (HTML5 Canvas)
  → Code stored in `community_games` DB table (status: pending)
  → Admin reviews in Admin Dashboard → approves/rejects
  → Approved games appear in the game list via iframe/sandboxed renderer
```

### Why Canvas/HTML instead of React components?

AI-generated React components can't be safely injected at runtime. Instead, the AI generates a **self-contained HTML5 Canvas game** (single HTML file with inline JS), which renders inside a sandboxed `<iframe>`. This is safe, isolated, and doesn't require build steps.

## Database Changes

**New table: `community_games**`


| Column      | Type        | Notes                               |
| ----------- | ----------- | ----------------------------------- |
| id          | uuid        | PK                                  |
| creator_id  | uuid        | references auth.users               |
| title       | text        | AI-generated or user-provided       |
| description | text        | Short description                   |
| genre       | text        | AI-classified                       |
| emoji       | text        | AI-picked                           |
| prompt      | text        | Original user description           |
| html_code   | text        | Full self-contained HTML game       |
| status      | text        | 'pending' / 'approved' / 'rejected' |
| admin_notes | text        | Feedback from admin                 |
| plays       | integer     | Default 0                           |
| created_at  | timestamptz | &nbsp;                              |


RLS: creators can view own; admins can view/update all; everyone can view approved games.

## New Edge Function: `generate-game`

- Accepts: `{ prompt: string }` 
- Validates user is authenticated + pro/ultra tier
- Calls Lovable AI (gemini-2.5-pro for complex code gen) with a system prompt instructing it to create a self-contained HTML5 Canvas game
- System prompt specifies: single HTML file, inline CSS/JS, canvas-based, scoring system, game over detection, `postMessage` for score reporting
- Stores result in `community_games` table
- Returns the generated game preview

## UI Changes

### 1. `SuggestGameForm.tsx` — Add "BUILD THIS GAME" section

- Below the existing submit form, add a divider and "BUILD THIS GAME✨" button (gated to pro/ultra)
- Free users see a locked badge pointing to upgrade
- On submit: calls `generate-game` edge function, shows loading state ("AI is building your game..."), then shows a preview iframe
- User can "Submit for Review" or "Try Again"

### 2. New component: `CommunityGameRenderer.tsx`

- Renders an approved community game inside a sandboxed iframe
- Listens for `postMessage` events from the iframe for score reporting
- Integrates with `GameOverScreen` for challenge/share buttons

### 3. `GamePage.tsx` — Handle community game IDs

- If gameId starts with `community-`, fetch from `community_games` table
- Render via `CommunityGameRenderer` instead of static component map

### 4. `games-data.ts` — Merge community games

- On the Index page, fetch approved community games and append to the GAMES list with a "Community" badge

### 5. Admin Dashboard — New "Community Games" tab

- List pending games with preview iframe
- Approve/reject buttons with optional notes
- View creator info

## Files Modified/Created


| File                                             | Action                                 |
| ------------------------------------------------ | -------------------------------------- |
| `supabase/functions/generate-game/index.ts`      | Create — AI game generation            |
| `src/components/SuggestGameForm.tsx`             | Edit — Add CREATE IDEA section         |
| `src/components/games/CommunityGameRenderer.tsx` | Create — iframe game renderer          |
| `src/components/admin/CommunityGamesTab.tsx`     | Create — admin review UI               |
| `src/pages/GamePage.tsx`                         | Edit — handle community game IDs       |
| `src/pages/Index.tsx`                            | Edit — merge community games into list |
| `src/pages/AdminDashboard.tsx`                   | Edit — add Community Games tab         |
| DB migration                                     | Create `community_games` table + RLS   |


## Security Considerations

- Sandboxed iframe with `sandbox="allow-scripts"` (no same-origin access)
- AI prompt injection mitigated by strict system prompt
- Rate limit: max 3 game creations per day per user
- Admin approval required before public visibility
- HTML content stored as text, never executed server-side