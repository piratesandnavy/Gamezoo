

## HeroAIBuilderSlide changes (`src/pages/Index.tsx`)

1. **Typewriter title** — replace static "GOT AN IDEA?" `<h2>` with a typewriter cycling between:
   - "Got an idea?"
   - "Challenge Your Friends with Games You Invent!"
   
   Use existing `useTypewriterPhrases` hook (already imported, line 14). Add a blinking caret `|`. Keep the lightbulb icon next to it.

2. **Bigger textbox** — bump `<Textarea>` `rows={3}` → `rows={6}` and add `min-h-[140px]`.

3. **Stack buttons vertically** — change buttons row from `flex flex-col sm:flex-row gap-2` to just `flex flex-col gap-2` (so SUBMIT IDEA sits on top of BUILD IT YOURSELF on all viewports). Both keep full width via `flex-1` → switch to `w-full`.

4. **Placeholder addition** — append to the textarea placeholder:
   - From: `"Describe your game idea… tap the mic to dictate!"`
   - To: `"Describe your game idea… tap the mic to dictate! Hit the CRAZY button to take your idea to next level!"`
   
   (The "CRAZY button" refers to the existing ✨ Spark button in the corner of the textarea.)

## GamePage fullscreen for community games (`src/pages/GamePage.tsx`)

The current fullscreen logic (lines 883–912) gates the fullscreen overlay/classes on `GameComponent` existing. Community games use `CommunityGameRenderer` instead and have no `GameComponent`, so the navbar fullscreen toggle silently does nothing for them.

**Fix**: replace every `isFullscreen && canAccess && GameComponent` condition with `isFullscreen && canAccess && (GameComponent || (isCommunityGame && communityGame))`. This enables the existing fullscreen overlay, sizing classes, and body-scroll lock for community games as well — no new UI needed; the navbar's existing fullscreen icon already dispatches the `navbar-fullscreen-toggle` event that GamePage listens for.

## Files touched
- `src/pages/Index.tsx` — `HeroAIBuilderSlide` only (4 small tweaks)
- `src/pages/GamePage.tsx` — fullscreen condition extended to include community games (3 occurrences in the `game-canvas` block)

No new files, no deps, no DB or edge-function changes.

