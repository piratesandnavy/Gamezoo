

# Investigation: Making Games Fullscreen During Play

## Current Architecture

The game page has this vertical stack:
```text
┌─────────────────────────┐
│ Navbar (4rem)           │
├─────────────────────────┤
│ ← Back · Title · Desc  │
│ Challenge banner        │
│ Stats bar (plays/PB/★)  │
├─────────────────────────┤
│ ┌─────────────────────┐ │
│ │   Game Card         │ │  ← constrained to max-w-lg/3xl/5xl
│ │   (gradient-card)   │ │
│ └─────────────────────┘ │
├─────────────────────────┤
│ Challenge / Bug Report  │
│ Admin controls          │
├─────────────────────────┤
│ Footer                  │
└─────────────────────────┘
```

Games get roughly **50-65% of viewport height** on most screens. Users are right to feel this is cramped.

## What Already Exists

**Tesla Mode** — a desktop-only fullscreen (`!isMobile` gated) triggered by a small Maximize icon in the game card corner. It uses `fixed inset-0 z-50` with a sidebar for game info. Mobile users never see this option, which is the majority complaining.

## Proposed Solution: "Focus Mode" — Auto-Expand on Play

When the game starts (first user interaction), the game card expands to fill the entire viewport. Navbar, stats, footer, and share/bug sections are hidden. A small floating exit button and score overlay remain visible.

### How It Works

**Entry**: When game component renders its active state (user clicks PLAY/START), the GamePage detects this and enters focus mode. We add an `isPlaying` state that individual games can signal, OR simpler: add a "tap to focus" expand button that's prominent and obvious, similar to how YouTube goes fullscreen.

**Simpler approach**: Keep the existing Tesla Mode logic but **remove the `!isMobile` gate** and restyle it for mobile. On mobile, instead of a sidebar, the game fills the full screen with floating overlays.

### Layout in Focus Mode

```text
Mobile:                          Desktop (existing Tesla style):
┌─────────────────────┐          ┌──────────────────┬──────────┐
│ [✕]          [score]│          │                  │ Info     │
│                     │          │     Game Card    │ sidebar  │
│                     │          │                  │          │
│     Game Card       │          │                  │          │
│     (100vh)         │          │                  │          │
│                     │          └──────────────────┴──────────┘
│                     │
│  [on-screen controls│
│   floating at bottom]│
│                     │
└─────────────────────┘
```

### On-Screen Controls

Controls already live inside each game component. In focus mode, they naturally expand with the game container since they're children of the game card. No special handling needed — the game card simply gets more vertical space, so controls that are positioned at the bottom of the game component stay at the bottom.

For games using canvas with fixed pixel dimensions (e.g., `width={W} height={H}`), the `boardScale` pattern already handles scaling up. The canvas will scale larger to fill the new space.

### Changes Required

**`src/pages/GamePage.tsx`** (single file):
1. Remove the `!isMobile` condition from all fullscreen/Tesla mode checks (lines 631, 637, 645, 651, 664, 670, 704)
2. On mobile fullscreen: skip the sidebar, just render the game card as `fixed inset-0 z-50` filling the screen
3. Make the expand button more prominent — larger, with text like "FULLSCREEN" instead of just a tiny icon
4. Add a floating score/exit overlay at the top of the fullscreen view on mobile

No changes needed to individual game components — they already fill their container via `flex-1` or `boardScale`.

### What Won't Change
- Game start screens (emoji + title + PLAY button) show in the normal card view
- GameOverScreen shows within the expanded view (already works in Tesla mode)
- After game over, user can exit fullscreen to see share/bug/leaderboard below

### Risk Assessment
- **Low risk**: This is mostly CSS changes to an existing pattern (Tesla mode) that already works
- **On-screen controls**: Already inside game components, will naturally have more room
- **Canvas games**: `boardScale` caps at 2.5x, preventing distortion on ultra-wide — this is already handled
- **Browser fullscreen API**: Not needed — we use CSS `fixed inset-0` which is more reliable across browsers and doesn't require user gesture permissions

