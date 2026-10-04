# Beat Block: Rhythm Runner Rebuild

## Outcome
Beat Block becomes a precise, serious rhythm-action runner rather than a random auto-scroller. The existing version stays out of discovery, Daily Challenge, and duels until the replacement is verified.

## Build
- Vault Beat Block through the central game roster while rebuilding it.
- Replace random obstacles with authored tracks built from deterministic beat patterns and clear jump, duck, and timing challenges.
- Add dependable keyboard, pointer, and touch controls with input buffering, variable-height jumping, and hold-to-duck behavior.
- Score player timing as Perfect, Good, or Miss; add combos, checkpoints, track progress, and difficulty-based pacing.
- Redesign the game as an adult audiovisual tunnel with crisp geometric obstacles, restrained neon, layered motion, particles, and synchronized sound.
- Show the selected pet or dragon in play, retain GameZoo difficulty behavior, and finish through the standard results screen.
- Update the title and catalog description to match the rebuilt experience.

## Technical Details
- Keep simulation, timing, collision, particles, and input in a `requestAnimationFrame` canvas loop with ref-held state.
- Use authored beat maps and fixed timestep-safe timing so challenge outcomes are consistent across device speeds.
- Use the existing sound, difficulty, pet/dragon, space-start, and results APIs.
- Validate at desktop and iPhone dimensions, including tap, hold, swipe/duck, keyboard, restart, and completion.
