

# Tier 2 Craft Upgrade: Snake → "PIXEL SNAKE"

## Audit — Current Gaps

| Principle | Current | Gap |
|---|---|---|
| 1. Core loop | Functional but flat — no feel to eating | Needs satisfying crunch on eat, body momentum feel |
| 2. Teach through play | Text: "Eat food, grow longer, don't crash" | Remove text, ball-on-paddle style auto-start |
| 3. Action → reaction | `playEat`/`playHit` only, zero visual feedback | Add particles on eat, ScorePop, screen shake on death, food pulse |
| 4. Clear goal state | Score + length shown, but no "how close" signal | Add milestone markers (next 50pts), streak/combo counter |
| 5. Difficulty curve | Speed ramps but first moments aren't tuned | Slow start, first food placed directly in path |
| 6. Juice | None — grid cells change color, that's it | Canvas renderer: food glow, snake trail, eat burst, death explosion |
| 7. Emotional arc | Flat throughout | Power-up food types, tension builds as snake fills board |
| 8. Meta-game | None | Combo system (turns without dying), milestone announcements |
| 9. Constraints | Good — single mechanic | Already fine, deepen with wrap-mode at high scores |
| 10. Endings | Uses GameOverScreen but no stat depth | Rich stat line, "board fill %" metric |
| 11. Sound | 3 generic sounds | Pitched eat sounds (higher as snake grows), ambient heartbeat at danger |
| 12. Playtest | N/A | Tuning pass |

---

## What Gets Built

### Canvas-Based Renderer
Replace the 225-cell DOM grid with a `<canvas>` element for smooth rendering, enabling:
- **Snake body gradient** — head is bright neon-green, tail fades to darker green
- **Food pulse animation** — gentle scale oscillation on the food cell
- **Eat particle burst** — 6-8 colored fragments fly out when food is eaten
- **Death explosion** — snake segments scatter outward with physics
- **Faint grid lines** — subtle background grid for spatial orientation
- **Snake eye** — two dots on the head showing current direction

### Silent Tutorial (Principle 2)
- Remove the instruction text "Eat food, grow longer, don't crash"
- On start: snake auto-moves right, first food placed at (10, 7) — directly in the snake's path so the player's first experience is eating without trying
- `ControlHint` overlay: "← → ↑ ↓ MOVE" fades after 4s
- First 3 seconds: snake moves at 60% speed

### Multi-Layer Feedback (Principle 3)
- **Eat**: particle burst + pitched sound + ScorePop + light screen shake + vibrate
- **Turn**: subtle directional swoosh sound
- **Death**: heavy screen shake + segment scatter animation + descending sound
- **Near-wall**: subtle red tint on the edge cells when head is 1 cell from wall

### Pitched Sound Scale (Principle 11)
Add `playSnakeEat(length: number)` to game-sounds.ts — maps snake length to a pentatonic scale so eating creates an ascending melody as you grow longer. Add `playSnakeTurn()` for a subtle directional tick. Add `playDangerPulse()` — a low heartbeat that plays when the snake fills >60% of the board.

### Combo System (Principles 7, 8)
- Track "moves since last food eaten" — when food is eaten within 10 moves of the last food, it's a combo
- Display "x2 COMBO!" / "x3 COMBO!" with escalating ScorePop size
- Combo multiplier: x1 base, x2 = 1.5x points, x3+ = 2x points
- Combo resets if you take too long between food

### Special Food Types (Principle 7 — Emotional Arc)
Every 5th food is a "golden apple" worth 30pts. Every 10th food is a "speed fruit" that temporarily slows the snake for 3 seconds (relief moment). Visual distinction: golden apple pulses yellow, speed fruit pulses blue.

### Tuned Difficulty Curve (Principle 5)
- First food: placed directly in snake's path (guaranteed early success)
- First 5 seconds: 60% speed
- Speed ramp: smoother curve using `useDifficulty` hook (already integrated)
- Death near walls: show a brief "ghost" of where you would have gone (fairness signal)

### Danger Indicators (Principles 4, 7)
- When snake fills >50% of board: subtle red pulse on border
- When snake fills >70%: `playDangerPulse()` heartbeat sound
- Board fill % shown in HUD alongside score

### Rich Ending (Principle 10)
- Update stat line: `"Length: {n} · {fill}% filled · {combo}x best combo"`
- Brief slow-mo on death (last 200ms plays at half speed)
- Snake segments animate outward before GameOverScreen appears

### Mobile Touch Controls
- Upgrade the current 4-button grid with swipe gesture support (touchstart → touchend delta)
- Keep buttons as fallback but make them more tactile (scale-on-press animation)

---

## Files Changed

| File | Change |
|---|---|
| `src/components/games/SnakeGame.tsx` | Full rewrite: canvas renderer, particles, combos, special food, danger indicators, swipe controls, proper silent tutorial |
| `src/lib/game-sounds.ts` | Add `playSnakeEat(pitch)`, `playSnakeTurn()`, `playDangerPulse()` functions |

No database changes. No new dependencies.

