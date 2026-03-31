

# Add Challenge Button to Loot Labyrinth Win Screen

## Problem
The Loot Labyrinth win screen (when all 3 floors are cleared) is a custom inline block that only shows "PLAY AGAIN". It's missing the Challenge button and consumable buttons that the standard `GameOverScreen` provides on death.

The death screen already uses `GameOverScreen` and has all buttons — this is only about the **win** screen.

## Fix

**`src/components/games/LootLabyrinthGame.tsx`**

Replace the custom win screen (lines 495-503) with the standard `GameOverScreen` component, same as the death path already uses. Wrap it with the "LABYRINTH CONQUERED" header and floor count, then delegate to `GameOverScreen` which already handles: challenge button, play again, consumables, score display, etc.

```
{won && (
  <div className="space-y-2 text-center">
    <p className="font-display text-2xl text-neon-green">🏆 LABYRINTH CONQUERED!</p>
    <p className="text-xs text-muted-foreground">All 3 floors cleared</p>
    <GameOverScreen gameId="loot-labyrinth" score={score} onRestart={reset} />
  </div>
)}
```

This gives the win screen the same challenge button, share, and sign-in prompt that every other game's end card has — no duplication, just reuse.

