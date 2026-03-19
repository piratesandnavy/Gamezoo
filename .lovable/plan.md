

# Carousel Timing, Hero Subtitle, and Card Overflow Fixes

## 1. Auto-rotate interval: 3s → 5s
Change the `setInterval` in `HeroCarousel` from `3000` to `5000` (line 162).

## 2. Hero subtitle: typewriter → static bullet points
- Keep `HeroSubtitle` component and `useTypewriterPhrases` import in the code (commented out or just unused)
- Replace the `<HeroSubtitle />` call (line 201) with a static `<ul>` showing the three `HERO_PHRASES` as bullet points, styled as muted text, centered, compact

## 3. Featured game card overflow on hover
The cards use `hover:scale-[1.02]` but the parent container has no `overflow-hidden`, so the scaled card bleeds outside.
- Add `overflow-hidden` to the carousel scroll container (line 179) to clip hover-scaled cards within bounds

## Files modified
- **`src/pages/Index.tsx`** — all three changes

