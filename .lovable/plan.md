# GameZoo Improvement Bundle #2

Eight improvements grouped into four themes. You can approve all or pick which to ship.

---

## Theme A — Pet Rescue: more ways to win, less brutality

### A1. Win = "complete a session well", not just `is_win`

**Root cause:** Most games never set `isWin: true` (they only have a score). So the `community_service_remaining` counter in `useHomePet.ts` rarely decrements, leaving the pet stranded at the shelter forever.

**Fix:**

- In `src/hooks/use-game-session.ts`: add a `derivedWin` helper. A session counts as a "rescue win" if **any** of the following:
  - `isWin === true` (explicit win games like Sudoku, Chess), OR
  - `score >= personalBest * 0.7` (beat 70% of your own PB — meaningful effort), OR
  - For first-time plays: `score >= median score for that game` (precomputed in `games-data.ts` as a `rescueThreshold` field, fallback 100).
- Pass `derivedWin` to `useHomePet.recordRescueProgress()` so the shelter counter decrements on real effort, not just on `is_win` flag.
- Update DB: add `rescue_threshold INT` column on `games` table OR ship as static config in `src/lib/games-data.ts` (preferred — no migration, instant).

### A2. Challenge-win counts as a rescue win

**Root cause:** Inviting friends and beating them is the most engaging path back, but currently doesn't help bring the pet home.

**Fix:**

- In `src/components/ChallengeButton.tsx` / challenge result handler: when the current user wins a challenge (their score > opponent's stored score on the challenge link), call the same `recordRescueProgress({ source: 'challenge' })` hook.
- Bonus: a challenge win counts as **2 wins** toward the shelter counter (vs 1 for a solo win) — incentivises social play.
- Telemetry: extend the existing `returned_via` column to support `'challenge'` value alongside `'game'` and `'fine'`.
- introduce the option of challenge a friend when pet is away.

### A3. Shadow Knight ("game6") — remove pet-killing, add opt-in pet-buff

**Root cause:** `ShadowQuestGame.tsx` is dark-themed with HP/death mechanics. Some users will be upset if their pet appears as a fighter that "dies".

**Fix:**

- In `ShadowQuestGame.tsx`: the player character is **never** the user's home pet. Hard-code "Shadow Knight" sprite (already does). Remove any logic that reads `home_pets.emoji` for the player.
- Add an optional **"Pet Companion" buff slot**: small pet sprite floats next to the knight giving +5% atk or +1 hp regen (cosmetic + tiny stat). Pet **cannot** take damage, cannot die, cannot be lost. Visual only.
- Add a one-line disclaimer on the start screen: *"Your pet stays safe at home — they're just cheering you on."*
- Confirm `games-data.ts` genre is tagged appropriately so it doesn't trigger the "Dark mood" mutation more than other horror games.

---

## Theme B — Game polish & graphics

### B1. Barrel Dash (`DonkeyKongGame.tsx`) — score glitch + graphics

**Root cause:**

- The `restart()` function calls `setScore(0)` but the JUMP button `onClick` (line 79) and the keyboard JUMP handler (line 33) BOTH do `setScore(s=>s+10)` on every jump. After game over, clicking "TRY AGAIN" → restart → but if the user mashes JUMP before the new game frame mounts, score increments from the stale closure. Worse: the on-screen JUMP button has no `gameOver` guard.

**Fix:**

- Wrap JUMP button + keyboard handler with `if (gameOver || !started) return;` guards.
- Move score-on-jump out of input handlers; instead award +10 only when the player actually lands on a higher platform (compare `pRef.current.y` before/after).
- Also fix line 61: the stray `<DifficultyPicker .../>` JSX outside any return is dead code that may cause TS noise — remove.
- Graphics upgrade: replace emoji-in-grid-cells render with a `<canvas>` render — pixel-art barrels rolling, animated hero sprite (2-frame walk), and a Donkey Kong-style girder background using `#5a3a1a` / `#c9871f` palette. Reuse the Tier-1 CSS animation pattern from PixelAnimal for the player.

### B2. Road Hopper (`FroggerGame.tsx` start screen routes to `RoofLeap`?)

**Root cause check needed during implementation:** the start screen shows "ROAD HOPPER" but the real Frogger component is `FroggerGame.tsx`. Visually low-fi (emoji on grid).

**Fix:**

- In `FroggerGame.tsx`, replace the emoji-grid renderer with a `<canvas>`:
  - Asphalt road bands with painted lane lines, animated tire-tracks
  - Pixel-art cars (3 vehicle types, 16×16 sprites) replacing 🚗 emojis
  - Pixel-art frog (2-frame hop animation) replacing 🐸
  - River with parallax wave shader, log sprites with bark texture
  - Goal lily pads with bloom glow on landing
- Keep mechanics identical — only the renderer changes.

### B3. Tile Match (`MahjongGame.tsx`) — graphics

**Root cause:** Currently flat coloured tiles with text labels.

**Fix:**

- Render tiles via `<canvas>` (single shared canvas) with:
  - Bamboo/dot/character traditional Mahjong faces drawn as pixel art (8 distinct designs)
  - Beveled tile edges (3-tone gradient: highlight top, body, shadow bottom)
  - Flip animation when revealing a pair (CSS rotateY on the wrapping div, canvas redraws front/back)
  - Match success: gold particle burst + chime (already in `game-sounds.ts`)
  - Match miss: red shake on the two flipped tiles

### B4. Psychedelic Escape (`SuperMarioGame.tsx`) — direction + low psychedelia graphics

**Root cause:**

- Player sprite never visually flips when moving left vs right (`facingLeft` is tracked but unused in render).
- Psychedelic effects are CSS `hueRotate` only — not actually trippy.

**Fix:**

- In the render block: when `facingLeft === true`, apply `ctx.scale(-1, 1)` + `ctx.translate(-x*2 - spriteW, 0)` around the player draw so the sprite flips.
- Add a clear "facing" indicator: small motion-blur trail behind the player in their travel direction.
- Upgrade psychedelia at high `pLvl`: add a fragment-shader-style canvas overlay (sin-wave displacement on a separate canvas, composited with `globalCompositeOperation: 'overlay'`), plus floating eyeball/spiral emoji particles. Currently `hueRotate` alone reads as "broken color", not "trip".

### B5. Slide 2048 (`Slide2048.tsx`) — needs a card design

**Root cause:** Uses raw 2048 colour palette (beige/orange) that breaks the GameZoo neon-arcade theme. No game card / framing.

**Fix:**

- Wrap the board in a gradient-card with `neon-border`, matching other games.
- Replace `TILE_COLORS` palette with neon HSL gradients tied to the project's design tokens (cyan→magenta→yellow progression, with white-glow at 2048).
- Add "next merge preview" mini-card on the side showing the highest tile achieved.
- Add a header strip with score + best score + restart button styled like other games' game-over cards (3px gradient border per `game-over-experience` memory).

### B6. Dungeon Crawl (`DungeonCrawlGame.tsx`) — mobile controls

**Root cause:** Game only listens for `ArrowKeys/WASD` + `Space`. Unplayable on touch devices.

**Fix:**

- Add a touch overlay on the canvas:
  - **Left half = D-pad** (4 directional buttons, follows `mobile-gameplay-controls` memory: 56px touch targets, semi-transparent, neon-cyan border)
  - **Right half = ATTACK button** (large round button, magenta glow, haptic feedback via `triggerHaptic('attack')`)
- On press, synthetically add to `keysRef.current` Set; on release, delete. This reuses the existing key-polling loop without engine changes.
- Auto-show touch controls when `useIsMobile()` returns true OR `'ontouchstart' in window`.
- Add `touch-none` class to canvas wrapper to prevent scroll hijacking.

---

## Theme C — Fullscreen consistency / flicker

### C1. Fullscreen flicker fix

**Root cause:** `GamePage.tsx` lines 882-944 toggle the game container between `"fixed inset-0"` (fullscreen) and a flow-positioned div (normal), causing the game's internal canvas to remount/reflow → games using `requestAnimationFrame` re-init, score state may reset, and user sees a flicker.

**Fix:**

- Use a CSS class swap (not a structural re-mount) for the fullscreen container. Keep one wrapper div, just toggle `data-fullscreen="true"` and use Tailwind's `data-` modifiers for layout, so React doesn't unmount the canvas subtree.
- Add `transform: translateZ(0)` and `will-change: transform` to the game container in fullscreen for GPU compositing — eliminates paint flashes.
- Add a 150ms fade transition on the backdrop overlay (`bg-background/95`) so entering/exiting fullscreen is smooth.
- Audit all games that read `window.innerWidth` on mount — replace with a `ResizeObserver` on the canvas parent so they adapt without remount.

### C2. "What's this game??" — unidentified game

**Root cause:** This question is in the user's feedback but the game isn't named. Cannot fix without identification.

**Fix:**

- During implementation, the assistant will use `code--read_session_replay` + `code--read_console_logs` to identify which game the user was viewing when they sent the message, then apply the appropriate graphics upgrade alongside the others.
- If unidentifiable, ask the user with a one-line follow-up after the rest ships.

---

## Files touched

- `src/hooks/use-game-session.ts` — derivedWin helper (A1)
- `src/components/home-pet/useHomePet.ts` — accept derivedWin from rescue progress (A1)
- `src/components/ChallengeButton.tsx` — rescue progress on challenge win (A2)
- `src/components/games/ShadowQuestGame.tsx` — never-die pet companion + disclaimer (A3)
- `src/components/games/DonkeyKongGame.tsx` — score glitch + canvas redesign (B1)
- `src/components/games/FroggerGame.tsx` — canvas + pixel art (B2)
- `src/components/games/MahjongGame.tsx` — canvas tiles + flip animation (B3)
- `src/components/games/SuperMarioGame.tsx` — sprite flip + true psychedelia overlay (B4)
- `src/components/games/Slide2048.tsx` — neon card design + token palette (B5)
- `src/components/games/DungeonCrawlGame.tsx` — touch D-pad + ATTACK button (B6)
- `src/pages/GamePage.tsx` — fullscreen no-remount class swap (C1)
- `src/lib/games-data.ts` — add `rescueThreshold` field per game (A1)
- New migration: extend `home_pets.returned_via` allowed values to include `'challenge'` (A2)

## Out of scope

- New game art assets beyond pixel-canvas drawings (no SVG/PNG illustrators)
- Re-tuning game balance/difficulty curves
- The unidentified "What's this game??" — flagged for runtime discovery (C2)

Approve all (A + B + C)Only Theme A (rescue wins)Only Theme B (game polish)Only Theme C (fullscreen fix)