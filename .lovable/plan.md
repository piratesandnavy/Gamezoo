

## UX Hardening: Disable Text Selection + Game Canvas Protection

Two files, ~20 lines total. Zero libraries, zero cost.

---

### File 1: `src/index.css` — Global CSS additions

In the existing `@layer base` block:
- Add `select-none` to the `body` rule to disable text selection site-wide
- Add new rules to re-enable selection on inputs/textareas
- Add `img` rule to prevent accidental image dragging

In the existing `@layer utilities` block:
- Add a `.game-canvas` utility class combining touch/scroll protections

```css
/* In @layer base */
body {
  @apply bg-background text-foreground font-body antialiased select-none;
}
input, textarea, [contenteditable] {
  @apply select-text;
}
img {
  -webkit-user-drag: none;
}

/* In @layer utilities */
.game-canvas {
  touch-action: manipulation;
  overscroll-behavior: none;
  -webkit-touch-callout: none;
}
```

### File 2: `src/pages/GamePage.tsx` — Game container wrapper

On the outer game wrapper div (around line 485–490), add:
- `className` includes `game-canvas`
- `onContextMenu={e => e.preventDefault()}` to block right-click during gameplay

This single wrapper protects all ~80+ games without editing any individual game file.

---

### What this covers

| Protection | How | Cost |
|---|---|---|
| No accidental text highlight | `select-none` on body | 0 |
| Inputs still editable | `select-text` on inputs | 0 |
| No image drag | `-webkit-user-drag: none` | 0 |
| No right-click in games | `onContextMenu` on wrapper | 0 |
| No double-tap zoom in games | `touch-action: manipulation` | 0 |
| No pull-to-refresh in games | `overscroll-behavior: none` | 0 |
| No iOS callout in games | `-webkit-touch-callout: none` | 0 |

