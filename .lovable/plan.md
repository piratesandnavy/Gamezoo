## Consolidated Fix Plan (6 items, optimized for ~5 credits)

Given the 5-credit limit, I recommend batching these into **3 implementation rounds** (2 items each), prioritizing by impact.

---

### Round 1: iPhone Zoom Fix + Solitaire Double-Tap (all cards)

**1. iPhone input zoom prevention**

- In `index.html`, update the viewport meta to add `maximum-scale=1` — this prevents Safari from zooming on input focus
- In `src/index.css`, add a global rule to force all inputs/textareas to `font-size: 16px` minimum (iOS zooms when font-size < 16px)

**2. Solitaire: double-tap any card to foundation**

- The `autoFoundation` function already works for any card (checks suit + rank against foundation top). The `handleColumnDoubleClick` already calls it for the top card of any column.
- Current limitation: it only works on the **top card** of a column (`cardIdx !== col.length - 1` guard). This is correct — you can only auto-send the topmost card.
- This should already work for all cards (not just aces). If it's not triggering on mobile, the issue is likely that `onDoubleClick` doesn't fire reliably on touch. Fix: add a tap-timing tracker that detects double-tap within 300ms and calls `autoFoundation`.

---

### Round 2: Zoo Keeper Ring Stats + Sort Defaults

**3. Zoo Keeper: circular ring stats (Apple Health style)**

- Replace the 4 linear stat bars (lines 701-727 of `ZooKeeperGame.tsx`) with 4 circular SVG rings arranged in a 2x2 grid
- Each ring: SVG circle with `stroke-dasharray`/`stroke-dashoffset` for the fill percentage, stat emoji icon centered inside
- Clicking a ring triggers the corresponding action (feed/wash/play/sleep) — eliminates the need for the separate 4-button grid below
- Remove the separate action buttons grid (lines 729-764) since rings now handle interaction
- Color coding: same 3-tier color system (red < 25%, yellow < 50%, green otherwise)

**4. Default sort changes**

- `Index.tsx` line 54: Change initial `sortBy` state from `"rating"` to `"popular"` (most played default for All Games)
- Top charts already default to index 0 which is `"plays"`. Change `topChartOptions` order to put `"rating"` first: `["rating", "plays", ...categories]` so Top Charts defaults to highest rated

---

### Round 3: Challenge Forwarding + Early Access Teaser

**5. Forward a challenge via Share API**

- In `ActiveChallenges.tsx`, add a "Forward" button (Share icon) on open/waiting challenges
- On click: use `navigator.share()` (with clipboard fallback) to share the challenge link `{origin}/game/{game_id}?challenge={challenge_id}`
- Available for both challenger and opponent on active challenges

**6. Show Ultra early-access titles to free/pro users**

- On the Index page (homepage), add a small "Coming Soon to Ultra" teaser section below the game grid
- Show the `COMING_SOON` titles from `UltraGamesShowcase.tsx` with a locked/blurred style and a "Go Ultra" CTA
- Keep it subtle — 1-2 cards with the game emoji, title, genre, and an "ULTRA EXCLUSIVE" badge

7. **when google sign in button is clicked , appropriately replace the caption with "signing in with Google..." and a waiting animation inside the button.** it keeps the users from clicking on the button over and over while its busy fetching authentication in the background. obveiously if it is really signing in we show this message.

---

### Technical Details


| File                                     | Changes                                                                                   |
| ---------------------------------------- | ----------------------------------------------------------------------------------------- |
| `index.html`                             | Add `maximum-scale=1` to viewport meta                                                    |
| `src/index.css`                          | Add `input, textarea, select { font-size: 16px !important }` for iOS                      |
| `src/components/games/SolitaireGame.tsx` | Add touch double-tap detection (300ms window) on column cards to trigger `autoFoundation` |
| `src/components/games/ZooKeeperGame.tsx` | Replace stat bars + action buttons with 4 interactive SVG ring circles (2x2 grid)         |
| `src/pages/Index.tsx`                    | Swap default sorts: Top Charts → rating first, All Games → most played                    |
| `src/components/ActiveChallenges.tsx`    | Add forward/share button on challenge rows                                                |
| `src/pages/Index.tsx`                    | Add "Coming Soon to Ultra" teaser section with locked early-access titles                 |
