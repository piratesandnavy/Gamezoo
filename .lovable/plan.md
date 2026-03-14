

## GameZoo Audit: What's Already Strong vs. What Needs Work

### Already Handled Well
| # | Issue | Status |
|---|---|---|
| 3 | No Progression | **Solid** — leaderboards, personal bests, death streaks, challenges |
| 5 | No Difficulty Curve | **Solid** — `useDifficulty` hook with auto-progression + user-selectable base |
| 6 | Ugly UI | **Solid** — consistent neon arcade theme, polished components |
| 7 | No Audio | **Solid** — 25+ procedural synth sounds, haptic feedback, global mute |
| 9 | Dead Ends | **Solid** — `GameOverScreen` with restart, Space shortcut, scroll-to-retry |
| 10 | No Identity | **Solid** — strong neon/arcade brand, per-game personality voices |

### Gaps Worth Addressing

**1. No Game Feel (Screen Shake + Juice)**
Some canvas games (Dragon's Keep, Loot Labyrinth) have particles, but most grid/emoji games have zero visual feedback on hits, scores, or deaths. No screen shake anywhere except PushTheRock.

**2. Terrible First 30 Seconds (No Onboarding)**
Every game dumps controls as a text line on the start screen ("Arrows + Space"). No animated demo, no contextual hints during play, no "try it" moment.

**4. Sloppy Collision** — Would need per-game audit; out of scope for a single pass.

**8. Performance** — Would need profiling; out of scope here.

---

## Plan: Add Game Feel + Onboarding Juice

### A. Screen Shake Utility + Integration

**New file: `src/hooks/use-screen-shake.ts`**
- A hook that returns a `shakeRef` (CSS class or transform style) and a `triggerShake(intensity)` function.
- Uses a short CSS animation (`translate` jitter for ~200ms) applied to the game container.
- Three intensity levels: `light` (hit/score), `medium` (damage/life lost), `heavy` (game over).

**New CSS keyframes in `src/index.css`:**
```css
@keyframes shake-light { 0%,100%{transform:translate(0)} 25%{transform:translate(-2px,1px)} 75%{transform:translate(2px,-1px)} }
@keyframes shake-medium { 0%,100%{transform:translate(0)} 20%{transform:translate(-4px,2px)} 60%{transform:translate(3px,-3px)} }
@keyframes shake-heavy { 0%,100%{transform:translate(0)} 15%{transform:translate(-6px,4px)} 45%{transform:translate(5px,-5px)} 80%{transform:translate(-3px,2px)} }
```

**Integration in `GamePage.tsx`:**
- Wrap the game component `<div>` with the shake class.
- Expose `triggerShake` via a context or by patching the `onGameOver` callback to auto-shake on game over.
- For per-action shakes: modify `game-sounds.ts` to dispatch a custom event (`window.dispatchEvent(new CustomEvent('game-shake', { detail: 'light' }))`) so any game that calls `playHit()` or `playLoseLife()` automatically shakes without per-game changes.

### B. Score Pop Animation

**New component: `src/components/games/ScorePop.tsx`**
- A floating `+10` / `+50` text that animates upward and fades out when score changes.
- Used in `GamePage.tsx` by detecting score changes from the game stats bar.
- Pure CSS animation, no library needed.

### C. Contextual Control Hints During Play

**Modify start screens across games:**
- Instead of static text like "Arrows + Space", show a 2-second animated mini-demo (arrow keys bouncing, spacebar pulsing) on the start screen.
- Add a subtle persistent hint overlay for the first 5 seconds of gameplay (e.g., "← → to move, SPACE to fire") that fades out automatically.
- This can be a shared `ControlHint` component that each game passes a controls config to.

---

### Summary of Changes

| File | Change |
|---|---|
| `src/hooks/use-screen-shake.ts` | New hook: shake state + trigger function |
| `src/index.css` | 3 new shake keyframe animations |
| `src/lib/game-sounds.ts` | Dispatch `game-shake` custom events from `playHit`, `playLoseLife`, `playGameOver` |
| `src/pages/GamePage.tsx` | Listen for `game-shake` events, apply shake class to game container |
| `src/components/games/ScorePop.tsx` | New floating score animation component |
| `src/components/games/ControlHint.tsx` | New auto-fading control hint overlay |

This addresses the two biggest gaps (game feel + onboarding) with centralized utilities that propagate to all 80+ games automatically, matching the same pattern used for sounds and haptics.

