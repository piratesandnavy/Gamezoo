

# Streamline "Share the Fun" → "Challenge a Friend"

## Current State
The `ShareButton` component is an expandable card titled "SHARE THE FUN" containing:
1. Description text
2. Copy Link button + Share button + QR code
3. A "CHALLENGE A FRIEND" button at the bottom

Clicking "CHALLENGE A FRIEND" opens a **separate fullscreen modal** (`ChallengeButton`) with:
- Trash talk input + 5 preset chips
- Fun wager label input + 4 preset chips
- Gem wager grid (8 options across 2 rows)
- "How it works" explainer box
- Create button

**Problem**: Two layers of UI. The expandable card is redundant — its only real purpose is hosting the challenge button. The challenge modal itself is crowded with too many options presented simultaneously.

## Proposed Redesign

### 1. Replace `ShareButton` card with a single "CHALLENGE A FRIEND" button
Remove the expandable "SHARE THE FUN" card entirely. Replace it with just the `ChallengeButton` (full-width variant). The copy-link and native-share functionality moves into the post-creation success screen (which already has copy + share + QR).

### 2. Simplify the challenge modal — two-step flow
Instead of showing everything at once, use a streamlined 2-step flow:

**Step 1 — Set the stakes** (primary screen)
- Header: ⚔️ 1v1 CHALLENGE / game title / your score
- Gem wager selector (keep the grid, reduce to 6 options: 10, 25, 50, 100, 1K, 10K)
- Big CTA: "CREATE CHALLENGE ⚔️"
- Small "Add trash talk or fun wager →" text link to reveal optional fields

**Step 2 — Share** (after creation, same as current success screen)
- QR code + copy + share + done

The trash talk + wager label fields become an **optional expandable section** in Step 1, collapsed by default. Most users won't use them, and they add visual noise.

### 3. Remove the 1M gem wager option
Nobody has 1M gems. Keep wagers realistic: 10, 25, 50, 100, 1K, 10K.

## Files Changed

| File | Change |
|---|---|
| `src/components/ShareButton.tsx` | Gut the expandable card. Render only `<ChallengeButton>` with a copy-link fallback for non-authenticated users |
| `src/components/ChallengeButton.tsx` | Collapse trash talk + wager label into an optional expandable section. Trim wager options from 8 → 6. Remove "HOW IT WORKS" box (the CTA label itself explains enough) |

