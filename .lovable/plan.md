## Plan: Glitchy bilingual hero text with cycling Chinese/English animation

### What changes

**Replace the static hero** `<h1>` **(lines 200-213) with a 3-line cycling animation component** that flips each line between English and Chinese on a timed loop, with a glitchy transition effect. keep the english font, size, and styling effects in tact and use a chinese font and styling thats similar in aesthetics to the english font styling.

**Remove the auto-slideshow** (the carousel auto-rotate interval on lines 167-178, pause/resume handlers, and dot indicators).

### Text content


| Line | English         | Chinese |
| ---- | --------------- | ------- |
| 1    | ONE PORTAL.     | 一個入口    |
| 2    | INFINITE GAMES. | 無限遊戲    |
| 3    | ALL THE FUN!    | 火力全開    |


### Animation cycle (repeating)

- **Step 1**: Line 1 → Chinese, Lines 2 & 3 → English
- **Step 2**: Line 1 → English, Line 2 → Chinese, Line 3 → English
- **Step 3**: Lines 1 & 2 → English, Line 3 → Chinese
- Then loops back to Step 1

Each step holds for ~2.5 seconds. Transitions use a brief glitch effect (opacity flicker + slight translateX jitter via CSS keyframes).

### Files to change

1. `**tailwind.config.ts**` — Add a `glitch-text` keyframe animation (quick horizontal jitter + opacity flicker over ~200ms).
2. `**src/pages/Index.tsx**`:
  - Replace the `<motion.h1>` block (lines 200-213) with a new `GlitchHero` component that:
    - Uses `useState` + `useEffect` with a 2.5s interval to cycle through steps 0/1/2
    - Renders 3 lines, each wrapped in `<AnimatePresence>` with a key that changes when the text flips language
    - Applies the glitch animation class during transitions
    - Keeps the same gradient styling on the English text (line 2 gradient, line 3 gold outline)
  - Remove the auto-rotate `useEffect` (lines 167-178), pause/resume handlers (lines 180-181), and the mouse/touch event props on the wrapper div
  - Remove the dot indicators section (lines 264-279)
  - Keep the featured game slides — they just won't auto-scroll anymore (manual swipe still works)

### Glitch effect detail

```text
@keyframes glitch-text {
  0%   { opacity: 1; transform: translateX(0); }
  20%  { opacity: 0.4; transform: translateX(-3px); }
  40%  { opacity: 0.8; transform: translateX(2px); }
  60%  { opacity: 0.3; transform: translateX(-1px); }
  80%  { opacity: 0.9; transform: translateX(1px); }
  100% { opacity: 1; transform: translateX(0); }
}
```

Duration: 200ms, applied once on each text swap via `AnimatePresence` enter animation.