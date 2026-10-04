# Mobile game controls and Pro undo

## What will change
- Hide the floating fullscreen close button on phone-sized screens so it cannot cover scores or HUD content; keep it available on larger screens.
- Standardize undo in Neon Checkers, Sudo Grid, SudoFlow, and Block Builder as a Pro/Ultra benefit.
- Show the normal `UNDO` caption for everyone. Free players see a lock icon; tapping the control opens the Plans screen directly.
- Preserve each game's existing undo behavior for Pro/Ultra players. Block Builder's paired redo history control will use the same membership gate so the history tools remain consistent.

## Technical details
- Add one shared game-history access helper/control so tier checks, lock display, and `/subscribe` navigation behave identically.
- Remove the old gem charge from Block Builder history actions and update gem-store copy that currently advertises undo/redo as a gem purchase.
- Keep unavailable Pro undo controls tappable for free players even when no move exists, while retaining normal disabled states for subscribed players.
- Verify the affected games and the mobile game header at iPhone dimensions.
