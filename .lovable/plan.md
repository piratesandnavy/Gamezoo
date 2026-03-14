## Add Haptic Feedback on Mobile

The Vibration API (`navigator.vibrate()`) is free, requires no libraries, and is already supported on Android Chrome and most mobile browsers (iOS Safari has limited support but fails silently).

### Approach

Add a `vibrate` helper to `src/lib/game-sounds.ts` and call it from the existing sound functions. Since every game already calls these sound functions for scoring, matching, victory, etc., haptics will automatically propagate to all 80+ games with zero per-game changes.

### Changes — single file: `src/lib/game-sounds.ts`

**Add a helper at the top:**

```ts
function vibrate(pattern: number | number[]) {
  navigator?.vibrate?.(pattern);
}
```

**Add `vibrate()` calls inside existing sound functions:**


| Function         | Vibration                        | Rationale               |
| ---------------- | -------------------------------- | ----------------------- |
| `playScore()`    | `vibrate(30)`                    | Light tap on scoring    |
| `playCapture()`  | `vibrate(40)`                    | Satisfying capture feel |
| `playMatch()`    | `vibrate([20, 30, 20])`          | Double pulse for match  |
| `playVictory()`  | `vibrate([50, 50, 50, 50, 100])` | Celebratory pattern     |
| `playLevelUp()`  | `vibrate([30, 30, 30, 30, 60])`  | Ascending feel          |
| `playGameOver()` | `vibrate([100, 50, 200])`        | Heavy finality          |
| `playHit()`      | `vibrate(60)`                    | Impact feedback         |
| `playCoin()`     | `vibrate(20)`                    | Quick pickup tap        |
| `playLoseLife()` | `vibrate(80)`                    | Loss thud               |
| `playInvalid()`  | `vibrate([30, 20, 30])`          | Error buzz              |


Vibration calls are placed *after* the mute check — haptics fire even when sound is muted (intentional: tactile feedback is separate from audio). If you'd prefer haptics to respect mute, we can gate them too.

One file, ~12 lines added.

&nbsp;

also, i didnt like that you removed gamezoo name label from the header. i wanted the play button to be more compact (perhaps with a smaller font on mobile). fix it.