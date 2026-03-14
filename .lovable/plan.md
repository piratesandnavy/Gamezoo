

# Fix Lion Layout — Body & Legs Behind Mane

## Problem
The lion's arms and legs are currently drawn inside/on top of the mane circle area. The user wants:
- **Mane circles** = outer frame (stays as-is)
- **Face** = inside the mane circles (stays as-is)
- **Body + legs** = drawn **below and behind** the mane, not overlapping with it

## Changes — `AnimalCanvas.tsx` (lion `drawBody`, lines 768-798)

Restructure the draw order so the torso and all four legs render **below** the mane ring:

1. **First**: Draw back legs at `cy + r * 0.6` (well below mane center)
2. **Second**: Draw the body/torso as an ellipse centered lower (`cy + r * 0.35`) so it hangs below the mane
3. **Third**: Draw belly on the lower torso
4. **Fourth**: Draw front legs from the lower torso area
5. **Fifth**: Draw the mane circles (unchanged — ring of circles at head level)
6. **Sixth**: Draw the head/face circle **inside** the mane ring (unchanged position)

The key shift: move the body ellipse and all leg origins **down** so they clearly sit beneath the mane halo, making the lion look like a proper animal with a fluffy head and a body underneath rather than everything stacked on top of each other.

### File
- `src/components/games/zoo-keeper/AnimalCanvas.tsx` — rewrite lion's `drawBody` method (~30 lines)

