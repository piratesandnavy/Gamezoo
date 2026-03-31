

# Fix Auto-Fullscreen on Mobile (iPhone)

## Problem
The auto-fullscreen feature only listens for `Space` keydown events. On iPhone/mobile:
- Users start games by **tapping** a button (e.g., "SLITHER", "START"), not pressing Space
- The `autoStart` flow dispatches a synthetic Space keydown, which can be unreliable on iOS
- The one-shot Space listener for manual starts never fires on touch devices

## Solution
Two changes to `src/pages/GamePage.tsx`:

### 1. Make autoStart fullscreen immediate (not dependent on Space event)
The `setIsFullscreen(true)` call on line 310 already runs before the synthetic Space dispatch — this part should work. But add a safety `touchstart` listener as a fallback for iOS.

### 2. Add touch-based fullscreen trigger for manual starts
Extend the one-shot listener (lines 323-332) to also listen for `touchstart` events on the game container. When the user taps anywhere in the game area for the first time, enter fullscreen — mirroring what Space does on desktop.

## Changes

| File | Change |
|---|---|
| `src/pages/GamePage.tsx` | In the one-shot fullscreen effect (~line 323): add a `touchstart` listener alongside the `keydown` listener. Both set `hasEnteredFullscreenRef.current = true` and call `setIsFullscreen(true)`. The touch listener should be scoped to the game card container (via ref) rather than `window` to avoid triggering on navigation taps. Also add a small delay (~100ms) so the touch doesn't conflict with the game's own start button handler. |

### Detail
```tsx
// Existing one-shot effect, extended:
useEffect(() => {
  const onKey = (e: KeyboardEvent) => {
    if (e.code === "Space" && !hasEnteredFullscreenRef.current) {
      hasEnteredFullscreenRef.current = true;
      setIsFullscreen(true);
    }
  };
  const onTouch = () => {
    if (!hasEnteredFullscreenRef.current) {
      hasEnteredFullscreenRef.current = true;
      setIsFullscreen(true);
    }
  };
  const container = gameCardRef.current; // existing ref for the game card
  window.addEventListener("keydown", onKey);
  container?.addEventListener("touchstart", onTouch, { once: true });
  return () => {
    window.removeEventListener("keydown", onKey);
    container?.removeEventListener("touchstart", onTouch);
  };
}, [gameId]);
```

This ensures that on iPhone, the first tap inside the game area triggers fullscreen — matching the desktop Space behavior.

