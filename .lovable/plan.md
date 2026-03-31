

# Unify Game Over Button Sizes

## Problem
The REVIVE and SLOW TIME consumable buttons are full-width with `w-full px-4 py-2`, while TRY AGAIN and CHALLENGE are compact inline buttons. This creates an unbalanced, non-gestalt layout.

## Solution
Make all four buttons the same style — uniform full-width rounded buttons in a vertical stack. The action buttons (TRY AGAIN, CHALLENGE) become full-width to match the consumables, creating a consistent column of equally-sized options.

```text
Before:                          After:
┌─────────────────────────┐      ┌─────────────────────────┐
│    💚 REVIVE ◇15        │      │    💚 REVIVE ◇15        │
├─────────────────────────┤      ├─────────────────────────┤
│    ⏳ SLOW TIME ◇20     │      │    ⏳ SLOW TIME ◇20     │
├─────────────────────────┤      ├─────────────────────────┤
│ [TRY AGAIN] [⚔CHALLENGE]│      │      TRY AGAIN          │
└─────────────────────────┘      ├─────────────────────────┤
                                 │    ⚔ CHALLENGE          │
                                 └─────────────────────────┘
```

## Changes

**`src/components/games/GameOverScreen.tsx`**:

1. **TRY AGAIN button** (line ~496-501): Change from inline `px-6 py-2` to `w-full px-4 py-2` matching consumable button height/width
2. **CHALLENGE button** (line ~503-505): Make it full-width with same border styling as consumables
3. **Container div** (line ~494): Change from `flex items-center justify-center gap-2` to `space-y-1.5` (vertical stack) to match the consumable section layout
4. Keep the same color differentiation (TRY AGAIN = primary cyan, CHALLENGE = neon-yellow border outline) so buttons remain visually distinct despite equal sizing

