# Enlarge Lion — Bigger Face & Body

## Changes in `AnimalCanvas.tsx`, lion's `drawBody` method (lines 768-798)

1. **Enlarge body/torso**: Increase ellipse from `0.65 × 0.45` to `0.8 × 0.55`, keep it lowered at `cy + r * 0.35`
2. **Enlarge belly**: Scale from `0.4 × 0.28` to `0.5 × 0.35`
3. **Widen leg spacing**: Push legs outward to match bigger body (back legs from `±0.38` to `±0.45`, front from `±0.28` to `±0.35`)
4. **Enlarge head/face circle**: Increase from `0.48 × 0.42` to `0.62 × 0.55` so it fills the mane hole completely or tighten the radius of teh mane to fit the face.
5. **Scale up/down snout, nose, eyes** in `drawFace` to match the size of head
6. **Adjust idle animation coordinates** in `drawExtras` to match new head/mane size

Single file edit, ~40 lines touched across `drawBody`, `drawFace`, and `drawExtras`.