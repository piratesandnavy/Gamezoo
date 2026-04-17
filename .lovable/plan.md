

# Hero Carousel: Infinite Loop + AI Builder Promo Slide

## Two changes to `HeroCarousel` in `src/pages/Index.tsx`

### 1. Infinite loop swipe (no reverse animation)

Currently, when user swipes left at the last slide, scroll just stops (browser native behavior). We need to make it loop seamlessly to slide 0 — and same for swiping right at slide 0 looping to the last.

**Approach: clone-trick (the standard infinite carousel pattern)**

Render slides as: `[lastClone, slide0, slide1, ..., slideN, firstClone]`

- On scroll, when user lands on `lastClone` (right edge), instantly (no animation) jump scrollLeft to `slide0` position.
- When user lands on `firstClone` (left edge), instantly jump to `slideN`.
- Use `scroll-behavior: auto` for the jump, then restore `smooth`.
- Track the "logical" active slide (0..N) for the dot indicator, ignoring clones.

This gives the perception of an endless roll in either direction without any reverse animation.

### 2. New "AI Builder" slide (the new last item — also looped)

Add a compact promo slide that lives in the same carousel rotation. It promotes "Build It Yourself" with focused content + 3-layer stacking inside the hero's restricted area.

**Slide content (focused, less text than the full SuggestGameForm):**

```text
┌──────────────────────────────────┐
│   ✨  BUILD IT YOURSELF          │
│   Tell our AI what to make.      │
│                                  │
│   ┌────────────────────────────┐ │  ← Layer 1: Input (always present)
│   │ "A neon snake in space..." │ │
│   └────────────────────────────┘ │
│   [ ✨ BUILD ]   [PRO]           │
└──────────────────────────────────┘
```

**Three stacked layers in the same restricted hero area:**

- **Layer 1 — Input (base):** compact textarea + BUILD button. Always visible.
- **Layer 2 — Waiting (overlays Layer 1 when building):** "WE ARE COOKING..." with rotating status messages (reuse `BUILDING_MESSAGES` pattern), pulsing wand icon, progress bar.
- **Layer 3 — Game preview (overlays both when ready):** generated game iframe (small, ~240px tall), title + emoji, "Challenge a friend" CTA, "Submitted for review" note.

Each layer uses `AnimatePresence` to fade/scale in over the previous one — they occupy the same restricted box so the slide doesn't grow taller and break the carousel rhythm.

**Reuses existing logic:** lift the build flow from `SuggestGameForm` (`handleBuildGame`, `building`, `builtGame`, loading messages) into a new lightweight `HeroAIBuilderSlide` subcomponent. Same edge function (`generate-game`), same auth/Pro gating with toasts, same notify-me mechanic — just trimmed UI.

**Guest/free user behavior:** input is interactive; clicking BUILD shows the existing toast ("Sign in to build" / "Upgrade to Pro") — same friction model already used in `SuggestGameForm`.

### 3. Dots indicator

- Total dots = `1 (hero) + featuredGames.length + 1 (AI builder)`
- Active dot derived from logical slide index (clone-aware)

## Files to edit

- **`src/pages/Index.tsx`** — rewrite `HeroCarousel`:
  - Add clone slides for infinite loop + scroll-jump logic
  - Add new `HeroAIBuilderSlide` subcomponent at the end of the slide array
  - Update dots to count the new slide

No other files touched. Edge function and DB are already in place.

## Technical details

- **Loop math:** `slides = [aiBuilder, hero, ...featured, aiBuilder, hero]` mapped as `[clone of last, ...real slides, clone of first]`. On `scroll` end (debounced ~120ms after `scrollend`-equivalent), if `activeRawIndex === 0` → set `scrollLeft = slideWidth * realCount` with `behavior:auto`; if `activeRawIndex === realCount + 1` → set `scrollLeft = slideWidth`.
- **No `scrollend` polyfill needed:** use existing scroll listener + a small idle timer (`setTimeout` reset on each scroll event) to detect "stopped".
- **Layer stacking:** AI builder slide uses `relative` container with `min-h-[420px]` (matches typical hero height); layers 2 & 3 are `absolute inset-0` with `AnimatePresence`.
- **State isolation:** `HeroAIBuilderSlide` owns its own `idea`, `building`, `builtGame` state — independent from the `SuggestGameForm` further down the page.
- Respects existing memory rules: no auto-rotation (manual swipe only), `scrollbar-hide`, `snap-mandatory`.

