

## Block Drop — 100x Upgrade Plan

### The Board Problem

The board is a 10:20 aspect ratio grid styled with `width: min(88vw, 70vh)` — on your 1030x842 viewport that's ~589px wide and ~1178px tall. You literally cannot see the floor. The board scrolls off screen. Players are stacking blind.

**Fix**: Constrain the board height, not width. Use `height: min(70vh, calc(100% - 120px))` and let width derive from that. The board should always fit fully visible with HUD + controls. Additionally, cap with `max-h-[70vh]` on the grid container per platform standard.

---

### Full 100x Upgrade

#### 1. Fix Board Sizing (critical)
- Flip the sizing: constrain by height first, derive width from `height * 0.5`
- Board + HUD + controls must all fit in viewport without scrolling
- Use the `flex-1 min-h-0` pattern on the board container so it shrinks to fit

#### 2. Ghost Piece (game-changer for playability)
- Render a translucent "ghost" showing exactly where the current piece will land
- Calculate drop position (same logic as hardDrop) and render with `opacity-20`
- This is THE feature that makes Tetris playable — tells you where the floor is without seeing it

#### 3. Next Piece Preview
- Show the upcoming piece in a small 4x4 preview box in the HUD bar
- Pre-generate the next piece on spawn, display it, then use it when current piece locks
- Gives players strategic planning ability

#### 4. On-Screen Controls (mobile/Tesla)
- Current controls are tiny `onClick` buttons with no `touch-none`, no pointer events
- Replace with proper D-pad layout: Left/Right cluster + Rotate/Drop cluster
- Add `touch-none` class, use `onPointerDown`/`onPointerUp` for repeat-move on hold
- Hold left/right should auto-repeat after 150ms delay (DAS — Delayed Auto Shift)

#### 5. Line Clear Animation
- When lines clear, flash them white for ~200ms before removing
- Add screen shake `"light"` on single, `"medium"` on double, `"heavy"` on tetris (4 lines)
- Fire confetti on a tetris (4-line clear)
- Add `playCapture` already exists but add `playVictory` + confetti for tetris

#### 6. Lock Delay
- When a piece lands on a surface, give 500ms before locking (resets on move/rotate)
- This is standard modern Tetris — prevents frustrating instant-locks at high speed
- Allows last-second adjustments that feel rewarding

#### 7. Wall Kicks
- Current rotate just fails if blocked. Add basic wall kick: try x±1, x±2 offsets
- Makes rotation feel forgiving and fluid instead of frustrating

#### 8. Combo System
- Track consecutive line clears (clearing lines on back-to-back drops)
- Display "x2 COMBO", "x3 COMBO" etc in HUD with score multiplier
- Back-to-back Tetris bonus (consecutive 4-line clears)

#### 9. Hold Piece
- Press C or tap a "Hold" button to stash current piece and swap with held piece
- Once per drop. Show held piece in HUD next to the next-piece preview
- Adds strategic depth

#### 10. Visual Polish
- Pieces should have subtle inner glow/gradient instead of flat color blocks
- Landing a piece: brief pulse animation on the locked cells
- Board edge: subtle glow line at the "danger zone" (row 4) when stack gets high

### Files Modified
- `src/components/games/TetrisGame.tsx` — complete rewrite

### Priority Order
Items 1-4 are critical (can't-ship-without). Items 5-7 are high-impact polish. Items 8-10 are the "100x" differentiators.

