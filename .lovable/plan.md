

# Auto-Fullscreen on Play & Play Again

## Problem
Users must manually click the fullscreen button after starting a game. The game should automatically enter fullscreen when gameplay begins.

## Solution
Automatically set `isFullscreen = true` in two places:

1. **On initial play** — in the existing `autoStart` effect (when navigating with `autoStart: true` from PLAY NOW buttons), also set `isFullscreen(true)`
2. **On Try Again / Play Again** — pass a callback from GamePage into GameOverScreen so that when the restart button is clicked, fullscreen is also re-engaged

For users who land on the game page directly (no autoStart), the game shows normally in the card. Once they interact with the start screen (press Space / click), we can detect the first game-over and auto-fullscreen on restart. Alternatively, the simplest approach: **auto-fullscreen whenever the game component mounts and the user has access** — since if they're on the page, they intend to play.

### Recommended approach (simplest)
Auto-enter fullscreen when `canAccess && GameComponent` is true and the game starts. Specifically:

1. **`autoStart` effect** (line ~305): add `setIsFullscreen(true)` alongside the Space key dispatch
2. **GameOverScreen `onRestart`** (line ~497): the `onRestart` callback already lives in GamePage — wrap it to also call `setIsFullscreen(true)` 
3. **First manual start**: Add a small effect that listens for the first Space keydown (the universal start trigger) and sets fullscreen — so even without autoStart, pressing Space to begin enters fullscreen

## Changes

| File | Change |
|---|---|
| `src/pages/GamePage.tsx` | In `autoStart` effect (~line 310): add `setIsFullscreen(true)`. Wrap the `onRestart` callback passed to game components to also call `setIsFullscreen(true)`. Add a one-shot listener for Space key that sets fullscreen on first game start. |

No changes to GameOverScreen or individual game components needed — the restart callback already flows through GamePage.

