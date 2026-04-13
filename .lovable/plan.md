## Plan: Add "Build Your Own" CTA card below Daily Challenge with parallax

### What changes

Add a new card directly below the Daily Challenge card in `src/pages/Index.tsx`. It will have a similar parallax reveal (slightly delayed scroll range) and contain a CTA encouraging users to build and share their own games.

### Card design

- Gradient border card matching the Daily Challenge style (`rounded-xl border border-primary/30 bg-gradient-to-r from-primary/10 via-accent/5 to-secondary/10`)
- Left icon: Wand2  icon in a colored circle
- Title: **"Create & Challenge Friends"**
- Subtitle: "Build your own games on GameZoo and challenge your friends"
- Small detail line: "No coding needed · Share instantly · Earn gems"
- Right side: arrow link to `/suggest` (the existing suggest-a-game form) or a relevant route
- Cursor pointer, hover border glow

### Parallax setup

Two new motion values from the existing `scrollY`:

```
const ctaY = useTransform(scrollY, [50, 250], [-20, 0]);
const ctaOpacity = useTransform(scrollY, [50, 200], [0.3, 1]);
```

Placed right after the DailyChallenge `motion.div` (line ~639), inside the same `{!searchQuery && ...}` guard.

### Files to edit

`**src/pages/Index.tsx**`

1. Add two new `useTransform` values (`ctaY`, `ctaOpacity`) after line 382
2. After the DailyChallenge `motion.div` (line ~639), add a new `motion.div` with the CTA card content, wrapped with `style={{ y: ctaY, opacity: ctaOpacity }}`
3. Card is a `Link` to `/suggest` (reusing the existing suggest-a-game route) with the designed content

No new files or components needed — it's a small inline card block.